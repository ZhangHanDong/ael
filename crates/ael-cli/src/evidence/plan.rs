//! A runner plan is a selection of existing cases. It cannot declare acceptance policy.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Component, Path};
use std::process::Command;

use ael_model::assurance::{AssuranceReport, EvidenceRecord, EvidenceResult};
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};

use super::adapter::{Log, Runner};
use super::advanced;
use super::dependencies::{Dependencies, ReuseScope};

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Plan {
    pub version: u32,
    #[serde(default)]
    pub inputs: Vec<String>,
    pub checks: Vec<Task>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Task {
    pub claim: String,
    pub obligation: String,
    pub scope: String,
    pub verifier: String,
    pub runner: Runner,
    /// Opt in to using one execution for multiple explicitly mapped checks.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub share_execution: bool,
    /// Additional files used by just this check, over and above all indexed sources.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub inputs: Vec<String>,
    /// Only opt in for a test whose cross-package inputs are declared Cargo dependencies.
    #[serde(default, skip_serializing_if = "ReuseScope::is_workspace")]
    pub reuse_scope: ReuseScope,
}

impl Task {
    pub fn record(&self, artifact: String, result: EvidenceResult, log: &Log) -> EvidenceRecord {
        let method = self.runner.method().to_owned();
        EvidenceRecord {
            claim: self.claim.clone(),
            obligation: self.obligation.clone(),
            scope: self.scope.clone(),
            verifier: self.verifier.clone(),
            producer: format!("ael/{method}"),
            method,
            result,
            artifact,
            reviewer: None,
            mutations: advanced::mutations(&self.runner, log),
        }
    }

    pub fn matches(&self, report: &AssuranceReport) -> bool {
        report
            .claims
            .iter()
            .filter(|c| c.claim == self.claim)
            .flat_map(|c| &c.obligations)
            .filter(|o| o.id == self.obligation)
            .flat_map(|o| &o.scopes)
            .filter(|s| s.scope == self.scope)
            .flat_map(|s| &s.checks)
            .any(|check| {
                check.method == self.runner.method()
                    && check.verifier == self.verifier
                    && match &self.runner {
                        Runner::CargoMutants { mutations, .. } => {
                            mutations.keys().eq(check.mutations.iter())
                        }
                        _ => check.mutations.is_empty(),
                    }
            })
    }
}

pub(super) fn local_input(root: &Path, path: &str) -> Result<std::path::PathBuf> {
    let relative = Path::new(path);
    ensure!(
        !path.is_empty()
            && relative
                .components()
                .all(|c| matches!(c, Component::Normal(_))),
        "expected a workspace-relative input: {path}"
    );
    let absolute = root
        .join(relative)
        .canonicalize()
        .with_context(|| format!("opening {path}"))?;
    ensure!(
        absolute.starts_with(root) && absolute.is_file(),
        "input outside workspace or not a file: {path}"
    );
    Ok(absolute)
}

impl Plan {
    pub fn validate(&self, root: &Path, report: &AssuranceReport) -> Result<()> {
        self.validate_shape(root)?;
        ensure!(!self.checks.is_empty(), "expected a nonempty plan");
        for task in &self.checks {
            ensure!(
                task.matches(report),
                "no matching declared check for {} / {} / {} / {} / {}",
                task.claim,
                task.obligation,
                task.scope,
                task.verifier,
                task.runner.method()
            );
        }
        Ok(())
    }

    pub fn validate_shape(&self, root: &Path) -> Result<()> {
        // Audit can explain the omissions in an empty selection. Execution cannot use it.
        ensure!(self.version == 1, "expected a version 1 plan");
        let mut seen = BTreeSet::new();
        for task in &self.checks {
            ensure!(
                task.reuse_scope.is_workspace() || matches!(task.runner, Runner::CargoTest { .. }),
                "cargo_dependencies requires a cargo_test runner"
            );
            ensure!(
                seen.insert((
                    &task.claim,
                    &task.obligation,
                    &task.scope,
                    &task.verifier,
                    task.runner.method()
                )),
                "duplicate runner for {} / {} / {}",
                task.claim,
                task.obligation,
                task.scope
            );
            task.runner.validate(root, &task.verifier)?;
        }
        Ok(())
    }

    /// Fingerprint non-indexed inputs, toolchain and runner selection before execution.
    /// Never store arbitrary environment values or credentials in the output.
    pub fn context(&self, engine: &ael_engine::Engine, workspace: &str) -> Result<BuildContext> {
        let root = engine.repo_root();
        let mut files = BTreeMap::new();
        let mut tools = BTreeMap::new();
        let (manifests, dependencies) = super::workspace::inputs(engine, workspace, &self.checks)?;
        let mut inputs = self
            .inputs
            .iter()
            .chain(&manifests)
            .map(String::as_str)
            .collect::<BTreeSet<_>>();
        for task in &self.checks {
            match &task.runner {
                Runner::Kani { manifest, .. } => {
                    inputs.insert(manifest);
                }
                Runner::CargoFuzz { .. } => {
                    inputs.extend(["fuzz/Cargo.toml", "fuzz/Cargo.lock"]);
                }
                Runner::CargoMutants { file, .. } => {
                    inputs.insert(file);
                }
                _ => {}
            }
            for &(program, args) in task.runner.tools() {
                let key = format!("{program} {}", args.join(" "));
                if tools.contains_key(&key) {
                    continue;
                }
                let version = Command::new(program)
                    .args(args)
                    .current_dir(root)
                    .output()
                    .with_context(|| format!("identifying {program}"))?;
                ensure!(version.status.success(), "could not identify {program}");
                tools.insert(key, String::from_utf8(version.stdout)?.trim().to_owned());
            }
        }
        for file in GLOBAL_INPUTS {
            if root.join(file).exists() {
                inputs.insert(file);
            }
        }
        for input in inputs {
            let bytes = std::fs::read(local_input(root, input)?)?;
            files.insert(input.to_owned(), digest(&bytes));
        }
        let mut supplemental = BTreeMap::new();
        for name in self.checks.iter().flat_map(|task| &task.inputs) {
            if !supplemental.contains_key(name) {
                let bytes = std::fs::read(local_input(root, name)?)?;
                supplemental.insert(name.clone(), digest(&bytes));
            }
        }
        Ok(BuildContext {
            dependencies,
            workspace: workspace.to_owned(),
            collector: concat!(env!("CARGO_PKG_VERSION"), "/3").to_owned(),
            supplemental,
            plan: digest(&serde_json::to_vec(self)?),
            platform: format!("{}-{}", std::env::consts::ARCH, std::env::consts::OS),
            tools,
            files,
            environment: environment(),
        })
    }
}

pub(super) const GLOBAL_INPUTS: [&str; 9] = [
    "Cargo.toml",
    "Cargo.lock",
    "rust-toolchain.toml",
    "rust-toolchain",
    ".cargo/config.toml",
    ".cargo/config",
    "package.json",
    "package-lock.json",
    "bun.lock",
];

pub(super) fn environment() -> BTreeMap<String, String> {
    let mut environment = BTreeMap::new();
    for key in [
        "CARGO_BUILD_TARGET",
        "RUSTFLAGS",
        "CARGO_ENCODED_RUSTFLAGS",
        "RUSTUP_TOOLCHAIN",
        "RUSTC",
        "RUSTC_WRAPPER",
        "RUSTC_WORKSPACE_WRAPPER",
        "RUSTDOCFLAGS",
        "RUST_TEST_THREADS",
        "CARGO_PROFILE_TEST_OPT_LEVEL",
        "CARGO_PROFILE_TEST_OVERFLOW_CHECKS",
        "CARGO_PROFILE_TEST_LTO",
        "CARGO_PROFILE_TEST_DEBUG",
        "CARGO_PROFILE_DEV_DEBUG",
        "NODE_OPTIONS",
    ] {
        if let Some(value) = std::env::var_os(key) {
            environment.insert(key.to_owned(), digest(value.as_encoded_bytes()));
        }
    }
    environment
}

pub(super) fn digest(bytes: &[u8]) -> String {
    blake3::hash(bytes).to_hex().to_string()
}

#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct BuildContext {
    pub plan: String,
    pub workspace: String,
    pub collector: String,
    pub supplemental: BTreeMap<String, String>,
    pub platform: String,
    tools: BTreeMap<String, String>,
    pub files: BTreeMap<String, String>,
    pub environment: BTreeMap<String, String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dependencies: Option<Dependencies>,
}

impl BuildContext {
    pub(super) fn toolchain(&self) -> Result<String> {
        Ok(digest(&serde_json::to_vec(&(
            &self.collector,
            &self.tools,
        ))?))
    }

    // Direct verification always uses fingerprint(), including the whole workspace.
    // The opt-in partition only affects the decision to run a test again.
    pub fn check_digest(&self, task: &Task) -> Result<String> {
        let source = match task.reuse_scope {
            ReuseScope::Workspace => self.workspace.clone(),
            ReuseScope::CargoDependencies => self
                .dependencies
                .as_ref()
                .context("missing Cargo dependency snapshot")?
                .fingerprint(task)?,
        };
        let selected = task
            .inputs
            .iter()
            .map(|name| {
                let hash = self
                    .supplemental
                    .get(name)
                    .with_context(|| format!("missing input digest for {name}"))?;
                Ok((name, hash))
            })
            .collect::<Result<BTreeMap<_, _>>>()?;
        Ok(digest(&serde_json::to_vec(&(
            &source,
            &self.collector,
            &self.platform,
            &self.tools,
            &self.environment,
            &self.files,
            task,
            selected,
        ))?))
    }

    pub fn fingerprint(&self) -> Result<String> {
        Ok(digest(&serde_json::to_vec(self)?))
    }
}
