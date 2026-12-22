//! Workbench delivery is an explicitly local, historical view. Only a CLI
//! collection can publish a snapshot. HTTP never reads raw run directories,
//! invokes plan.context(), probes tools, verifies a key or selects a file.
mod store;

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

use ael_engine::Engine;
use ael_model::assurance::AssuranceReport;
use ael_model::assurance::delivery::{
    DeliveryAttempt, DeliverySnapshot, InputMatch, SavedDelivery,
};
use ael_model::assurance::diff::{CheckIdentity, EvidencePoint};
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};

use super::plan::{GLOBAL_INPUTS, Plan, digest, environment};
use super::{assessment, diff, history};
use store::Pointer;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Projection {
    delivery: SavedDelivery,
    // None for a plan supplied from outside the worktree.
    plan: Option<PathBuf>,
    files: BTreeMap<String, String>,
    environment: String,
}

impl Projection {
    fn inputs(&self, root: &Path) -> Result<InputMatch> {
        let Some(path) = &self.plan else {
            return Ok(InputMatch::Unknown);
        };
        let plan: Plan = serde_json::from_slice(&store::bytes(root, path, 8 * 1024 * 1024)?)?;
        if self.delivery.origin.plan != digest(&serde_json::to_vec(&plan)?)
            || self.delivery.origin.platform
                != format!("{}-{}", std::env::consts::ARCH, std::env::consts::OS)
            || self.environment != digest(&serde_json::to_vec(&environment())?)
        {
            return Ok(InputMatch::Changed);
        }
        // Also notice files which were absent when context() ran.
        for name in GLOBAL_INPUTS {
            if !self.files.contains_key(name) && store::present(root, Path::new(name))? {
                return Ok(InputMatch::Changed);
            }
        }
        let mut remaining = 128_u64 * 1024 * 1024;
        for (name, expected) in &self.files {
            let bytes = store::bytes(root, Path::new(name), remaining.min(32 * 1024 * 1024))?;
            remaining -= bytes.len() as u64;
            if digest(&bytes) != *expected {
                return Ok(InputMatch::Changed);
            }
        }
        Ok(InputMatch::Matching)
    }
}

/// Mark an attempt before preflight, so a blocked check cannot silently leave
/// an older run appearing to be the current result.
pub(super) struct Attempt {
    root: PathBuf,
    generation: u64,
    finished: bool,
}

impl Attempt {
    pub fn begin(root: &Path, directory: &Path) -> Result<Option<Self>> {
        if !store::managed(root, directory)? {
            return Ok(None);
        }
        let generation = store::update(root, |pointer| {
            pointer.generation = pointer
                .generation
                .checked_add(1)
                .context("generation overflow")?;
            pointer.attempt = DeliveryAttempt::Collecting;
            Ok(pointer.generation)
        })?;
        Ok(Some(Self {
            root: root.into(),
            generation,
            finished: false,
        }))
    }

    pub fn complete(
        mut self,
        directory: &Path,
        plan: &Path,
        evaluated: &AssuranceReport,
    ) -> Result<()> {
        let run = history::open(directory)?;
        let report = run.replay()?;
        ensure!(
            &report == evaluated,
            "saved run does not reproduce the completed assessment"
        );
        let mut origin = EvidencePoint::from(&report);
        diff::recorded_point(&mut origin, &run)?;
        let mut files = run.context.files.clone();
        files.extend(run.context.supplemental.clone());
        let plan = store::worktree_relative(&self.root, plan)?;
        let mut current = Projection {
            delivery: SavedDelivery {
                generation: self.generation,
                origin,
                report,
                comparison: None,
            },
            files,
            plan,
            environment: digest(&serde_json::to_vec(&run.context.environment)?),
        };
        store::update(&self.root, |pointer| {
            if pointer.generation != self.generation {
                return Ok(());
            }
            // Damaged or absent history cannot be used as a baseline. A fresh
            // completed run can still establish a new history.
            if let Ok(Some(previous)) = pointer.read(&self.root) {
                let previous = previous.delivery;
                let selected: BTreeSet<_> = previous
                    .report
                    .observations
                    .iter()
                    .map(|o| {
                        let r = &o.record;
                        CheckIdentity {
                            claim: r.claim.clone(),
                            obligation: r.obligation.clone(),
                            scope: r.scope.clone(),
                            verifier: r.verifier.clone(),
                            method: r.method.clone(),
                        }
                    })
                    .collect();
                let mut comparison = diff::compare_recorded(
                    &previous.report,
                    &selected,
                    &run,
                    &current.delivery.report,
                )?;
                comparison.from = previous.origin;
                current.delivery.comparison = Some(comparison);
            }
            pointer.publish(&self.root, &current)
        })?;
        self.finished = true;
        Ok(())
    }
}

impl Drop for Attempt {
    fn drop(&mut self) {
        if self.finished {
            return;
        }
        // On I/O failure a collecting marker is still safer than an old pass.
        let _ = store::update(&self.root, |pointer| {
            if pointer.generation == self.generation {
                pointer.attempt = DeliveryAttempt::Failed;
            }
            Ok(())
        });
    }
}

fn snapshot(engine: &mut Engine) -> Result<DeliverySnapshot> {
    let pointer = Pointer::load(engine.repo_root())?;
    let mut response = DeliverySnapshot {
        generation: pointer.generation,
        attempt: pointer.attempt,
        ..DeliverySnapshot::default()
    };
    let Some(snapshot) = pointer.read(engine.repo_root())? else {
        return Ok(response);
    };
    let inventory = engine.assurance_inventory(false, None);
    response.inputs = match inventory.as_ref().ok().and_then(assessment) {
        None => InputMatch::Blocked,
        Some(current) => {
            response.current_workspace = Some(current.revision.clone());
            let origin = &snapshot.delivery.origin;
            let checkout = engine.git_state();
            if origin.workspace != current.revision
                || origin.commit != checkout.head
                || origin.dirty.is_some_and(|dirty| dirty != checkout.dirty)
            {
                InputMatch::Changed
            } else if origin.commit.is_none() || origin.dirty.is_none() {
                InputMatch::Unknown
            } else {
                snapshot
                    .inputs(engine.repo_root())
                    .unwrap_or(InputMatch::Unknown)
            }
        }
    };
    response.latest = Some(snapshot.delivery);
    Ok(response)
}

pub(crate) fn read(engine: &mut Engine) -> DeliverySnapshot {
    snapshot(engine).unwrap_or_else(|_| DeliverySnapshot {
        attempt: DeliveryAttempt::Unavailable,
        ..DeliverySnapshot::default()
    })
}
