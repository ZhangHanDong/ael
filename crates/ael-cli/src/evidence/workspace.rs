//! Bind Cargo's package selection to the repository that supplied the verifier.
//! Compiler events include dependencies, so a manifest event alone is insufficient.

use std::path::{Path, PathBuf};
use std::process::Command;

use anyhow::{Context, Result, ensure};
use serde::Deserialize;

use super::adapter::{Runner, symbol};
use super::dependencies::{Dependencies, ReuseScope};
use super::plan::{Task, local_input};

#[derive(Deserialize)]
pub(super) struct Workspace {
    workspace_root: PathBuf,
    pub packages: Vec<Package>,
}

#[derive(Deserialize)]
pub(super) struct Package {
    pub id: String,
    pub name: String,
    pub manifest_path: PathBuf,
    pub dependencies: Vec<Dependency>,
    targets: Vec<Target>,
}

#[derive(Deserialize)]
pub(super) struct Dependency {
    pub path: Option<PathBuf>,
}

#[derive(Deserialize)]
struct Target {
    kind: Vec<String>,
    name: String,
    src_path: PathBuf,
}

fn package_name(task: &Task) -> Option<&str> {
    match &task.runner {
        Runner::CargoTest { package, .. }
        | Runner::CargoClippy { package, .. }
        | Runner::Loom { package, .. }
        | Runner::CargoMutants { package, .. } => Some(package),
        _ => None,
    }
}

impl Workspace {
    pub fn owner(&self, path: &Path) -> Option<&Package> {
        // A workspace may have both a root package and nested members.
        self.packages
            .iter()
            .filter(|p| {
                p.manifest_path
                    .parent()
                    .is_some_and(|d| path.starts_with(d))
            })
            .max_by_key(|p| p.manifest_path.components().count())
    }

    fn validate(&self, root: &Path, task: &Task, name: &str) -> Result<()> {
        let file = match &task.runner {
            Runner::CargoClippy { manifest, .. } => manifest,
            _ => symbol(&task.verifier)?.0,
        };
        let path = local_input(root, file)?;
        let package = self
            .owner(&path)
            .context("no workspace package owns the verifier")?;
        ensure!(package.name == name, "package {name} does not own {file}");
        match &task.runner {
            Runner::CargoClippy { .. } => ensure!(
                package.manifest_path == path,
                "Clippy must target the bound package manifest"
            ),
            Runner::CargoMutants { target, file, .. } => {
                let source = local_input(root, file)?;
                ensure!(
                    self.owner(&source).is_some_and(|p| p.name == name)
                        && package.targets.iter().any(|t| {
                            t.src_path == path
                                && t.kind.iter().any(|k| k == "test")
                                && target.strip_prefix("test:") == Some(t.name.as_str())
                        }),
                    "mutation source and bound test target must belong to {name}"
                );
            }
            _ => {}
        }
        Ok(())
    }
}

pub(super) fn inputs(
    engine: &ael_engine::Engine,
    revision: &str,
    tasks: &[Task],
) -> Result<(Vec<String>, Option<Dependencies>)> {
    let root = engine.repo_root();
    if !tasks.iter().any(|task| package_name(task).is_some()) {
        return Ok((Vec::new(), None));
    }
    let result = Command::new("cargo")
        .args([
            "metadata",
            "--locked",
            "--offline",
            "--no-deps",
            "--format-version",
            "1",
        ])
        .current_dir(root)
        .output()
        .context("reading Cargo workspace metadata")?;
    ensure!(
        result.status.success(),
        "could not identify Cargo packages: {}",
        String::from_utf8_lossy(&result.stderr)
    );
    let workspace: Workspace = serde_json::from_slice(&result.stdout)?;
    ensure!(
        workspace.workspace_root == root,
        "run the plan from the Cargo workspace root"
    );
    for task in tasks {
        if let Some(name) = package_name(task) {
            workspace.validate(root, task, name)?;
        }
    }
    let dependencies = tasks
        .iter()
        .any(|t| t.reuse_scope == ReuseScope::CargoDependencies)
        .then(|| Dependencies::capture(engine, revision, &workspace))
        .transpose()?;
    let manifests = workspace
        .packages
        .iter()
        .map(|p| {
            Ok(p.manifest_path
                .strip_prefix(root)?
                .to_str()
                .context("non-UTF-8 Cargo manifest path")?
                .to_owned())
        })
        .collect::<Result<_>>()?;
    Ok((manifests, dependencies))
}
