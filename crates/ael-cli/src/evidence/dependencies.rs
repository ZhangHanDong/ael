//! Opt-in reuse for reviewed Cargo tests. Manifest, lock, definition, non-Rust
//! and unowned inputs remain global. Runtime reads outside Cargo must be added
//! explicitly to the plan or the check must keep its default workspace scope.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;
use std::process::Command;

use ael_engine::Engine;
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};

use super::adapter::Runner;
use super::plan::{Task, digest};
use super::workspace::Workspace;

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum ReuseScope {
    #[default]
    Workspace,
    CargoDependencies,
}

impl ReuseScope {
    #[expect(
        clippy::trivially_copy_pass_by_ref,
        reason = "Serde passes a field reference to skip_serializing_if"
    )]
    pub fn is_workspace(&self) -> bool {
        *self == Self::Workspace
    }
}

#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Dependencies {
    pub common: String,
    pub packages: BTreeMap<String, String>,
    edges: BTreeMap<String, BTreeSet<String>>,
    anchors: BTreeMap<String, BTreeSet<String>>,
}

#[derive(Deserialize)]
struct Metadata {
    packages: Vec<Resolved>,
    resolve: Resolve,
}

#[derive(Deserialize)]
struct Resolved {
    id: String,
    source: Option<String>,
}

#[derive(Deserialize)]
struct Resolve {
    nodes: Vec<Node>,
}

#[derive(Deserialize)]
struct Node {
    id: String,
    dependencies: Vec<String>,
}

// Cargo IDs contain absolute paths. Resolve them in memory and persist only member
// names. Traverse through registry dependencies as they can depend on a local patch.
fn resolved_edges(root: &Path, ws: &Workspace) -> Result<BTreeMap<String, BTreeSet<String>>> {
    let rustc = Command::new("rustc")
        .arg("-vV")
        .current_dir(root)
        .output()?;
    ensure!(rustc.status.success(), "could not identify the host");
    let host = std::str::from_utf8(&rustc.stdout)?
        .lines()
        .find_map(|s| s.strip_prefix("host: "))
        .context("missing host triple")?;
    let output = Command::new("cargo")
        .args([
            "metadata",
            "--format-version",
            "1",
            "--locked",
            "--offline",
            "--all-features",
            "--filter-platform",
            host,
        ])
        .current_dir(root)
        .output()?;
    ensure!(
        output.status.success(),
        "cannot resolve Cargo reuse inputs offline; populate the locked host dependencies or use workspace scope: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    let metadata: Metadata = serde_json::from_slice(&output.stdout)?;
    let members: BTreeMap<_, _> = ws
        .packages
        .iter()
        .map(|p| (p.id.as_str(), p.name.as_str()))
        .collect();
    let locals: BTreeSet<_> = metadata
        .packages
        .iter()
        .filter(|p| p.source.is_none())
        .map(|p| p.id.as_str())
        .collect();
    ensure!(
        locals == members.keys().copied().collect(),
        "selective reuse requires all local Cargo packages to be workspace members"
    );
    let nodes: BTreeMap<_, _> = metadata
        .resolve
        .nodes
        .iter()
        .map(|n| (n.id.as_str(), &n.dependencies))
        .collect();
    let mut edges = BTreeMap::new();
    for package in &ws.packages {
        let mut deps = BTreeSet::new();
        let mut pending = vec![package.id.as_str()];
        let mut visited = BTreeSet::new();
        while let Some(id) = pending.pop() {
            if !visited.insert(id) {
                continue;
            }
            if id != package.id
                && let Some(name) = members.get(id)
            {
                deps.insert((*name).to_owned());
                continue;
            }
            let children = nodes.get(id).context("incomplete Cargo dependency graph")?;
            pending.extend(children.iter().map(String::as_str));
        }
        // Also retain optional, build, dev and platform-specific local edges
        // even if Cargo's filtered resolve graph did not activate them.
        for path in package
            .dependencies
            .iter()
            .filter_map(|d| d.path.as_deref())
        {
            let member = ws
                .packages
                .iter()
                .find(|p| p.manifest_path.parent() == Some(path))
                .context("local path dependency outside the checked workspace")?;
            deps.insert(member.name.clone());
        }
        ensure!(
            edges.insert(package.name.clone(), deps).is_none(),
            "ambiguous Cargo package name"
        );
    }
    Ok(edges)
}

impl Dependencies {
    pub fn capture(engine: &Engine, revision: &str, ws: &Workspace) -> Result<Self> {
        let input = engine.assurance_sources()?;
        ensure!(
            input.revision == revision,
            "workspace changed before dependency analysis"
        );
        let root = engine.repo_root();
        let edges = resolved_edges(root, ws)?;
        let mut grouped: BTreeMap<_, Vec<_>> =
            edges.keys().map(|k| (k.clone(), Vec::new())).collect();
        let mut common = Vec::new();
        for (file, hash) in input.files {
            let owner = file
                .ends_with(".rs")
                .then(|| ws.owner(&root.join(&file)))
                .flatten();
            if let Some(package) = owner {
                grouped
                    .get_mut(&package.name)
                    .context("missing workspace member")?
                    .push((file, hash));
            } else {
                common.push((file, hash));
            }
        }
        let packages = grouped
            .into_iter()
            .map(|(name, files)| Ok((name, digest(&serde_json::to_vec(&files)?))))
            .collect::<Result<_>>()?;
        let mut anchors = BTreeMap::new();
        let graph = &engine
            .cached_workspace()
            .context("missing checked specification")?
            .graph;
        for (key, binding) in &graph.impl_bindings {
            if binding.obligations.is_empty() {
                continue;
            }
            let mut names = BTreeSet::new();
            let code = binding.code.iter().map(ael_model::CodeRef::file_path);
            let verifiers = binding
                .verifiers
                .iter()
                .map(ael_model::VerifierRef::file_path);
            for path in code.chain(verifiers) {
                let Some(path) = path else {
                    // An unqualified symbol or label can move between packages.
                    names.extend(edges.keys().cloned());
                    break;
                };
                if let Some(package) = ws.owner(&root.join(path)) {
                    names.insert(package.name.clone());
                }
            }
            anchors.insert(key.to_string(), names);
        }
        Ok(Self {
            common: digest(&serde_json::to_vec(&(input.definition, common))?),
            packages,
            edges,
            anchors,
        })
    }

    pub fn selection<'a>(&'a self, task: &Task) -> Result<BTreeMap<&'a str, &'a str>> {
        let Runner::CargoTest { package, .. } = &task.runner else {
            anyhow::bail!("expected a Cargo test")
        };
        let mut pending: Vec<_> = self
            .anchors
            .get(&task.claim)
            .context("missing claim anchors")?
            .iter()
            .map(String::as_str)
            .collect();
        pending.push(package);
        let mut selected = BTreeMap::new();
        while let Some(name) = pending.pop() {
            let (name, hash) = self
                .packages
                .get_key_value(name)
                .context("missing package digest")?;
            if selected.insert(name.as_str(), hash.as_str()).is_some() {
                continue;
            }
            let edges = self.edges.get(name).context("missing package edges")?;
            pending.extend(edges.iter().map(String::as_str));
        }
        Ok(selected)
    }

    pub fn fingerprint(&self, task: &Task) -> Result<String> {
        Ok(digest(&serde_json::to_vec(&(
            "cargo_dependencies/v1",
            &self.common,
            self.selection(task)?,
        ))?))
    }
}
