//! Reuse decisions are per observation. A fresh evaluation of the current plan
//! still decides the gate, and the original execution revision stays in the receipt.

use std::collections::BTreeMap;
use std::io::Write;
use std::process::ExitCode;

use ael_model::assurance::EvidenceResult;
use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};

use super::history::Run;
use super::plan::{BuildContext, Plan, Task};
use crate::OutputArgs;

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
pub(super) enum Reason {
    New,
    WorkspaceChanged,
    DependencyChanged,
    RunnerChanged,
    InputsChanged,
    Retry,
    Reusable,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Receipt {
    pub fingerprint: String,
    pub reason: Reason,
    pub executed_at_revision: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shared_with: Option<usize>,
}

/// The zero-based index of the first *fresh* execution of this exact selection.
/// Previous runs keep their original provenance. Never supply a different case
/// with an old observation just because its command is the same.
#[derive(Default)]
pub(super) struct SharedRuns(BTreeMap<Vec<u8>, usize>);

impl SharedRuns {
    pub fn source(&mut self, task: &Task, reason: Reason, index: usize) -> Result<Option<usize>> {
        if !task.share_execution || reason == Reason::Reusable {
            return Ok(None);
        }
        let key =
            serde_json::to_vec(&(&task.verifier, &task.runner, &task.inputs, task.reuse_scope))?;
        let first = *self.0.entry(key).or_insert(index);
        Ok((first != index).then_some(first))
    }
}

#[derive(Serialize)]
pub(super) struct Decision<'a> {
    claim: &'a str,
    obligation: &'a str,
    scope: &'a str,
    verifier: &'a str,
    method: &'a str,
    pub reason: Reason,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    dependencies: Vec<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    changed_packages: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shared_with: Option<usize>,
    #[serde(skip)]
    pub index: Option<usize>,
}

fn same_check(a: &Task, b: &Task) -> bool {
    a.claim == b.claim
        && a.obligation == b.obligation
        && a.scope == b.scope
        && a.verifier == b.verifier
        && a.runner.method() == b.runner.method()
}

pub(super) fn decisions<'a>(
    plan: &'a Plan,
    context: &BuildContext,
    prior: Option<&Run>,
) -> Result<Vec<Decision<'a>>> {
    let mut shared = SharedRuns::default();
    plan.checks
        .iter()
        .enumerate()
        .map(|(index, task)| {
            let old = prior.and_then(|run| {
                run.plan
                    .checks
                    .iter()
                    .position(|other| same_check(task, other))
                    .map(|i| (run, i))
            });
            let mut dependencies = Vec::new();
            let mut changed_packages = Vec::new();
            if !task.reuse_scope.is_workspace() {
                let current = context
                    .dependencies
                    .as_ref()
                    .context("missing dependency snapshot")?;
                let selection = current.selection(task)?;
                dependencies.extend(selection.keys().copied().map(str::to_owned));
                if let Some((run, i)) = old
                    && !run.plan.checks[i].reuse_scope.is_workspace()
                {
                    let previous = run
                        .context
                        .dependencies
                        .as_ref()
                        .context("missing prior dependencies")?
                        .selection(&run.plan.checks[i])?;
                    changed_packages.extend(
                        selection
                            .keys()
                            .chain(previous.keys())
                            .filter(|name| selection.get(**name) != previous.get(**name))
                            .map(|s| (*s).to_owned()),
                    );
                    changed_packages.sort();
                    changed_packages.dedup();
                }
            }
            let reason = if let Some((run, i)) = old {
                let old_scope = run.plan.checks[i].reuse_scope;
                if run.context.workspace != context.workspace
                    && (task.reuse_scope.is_workspace()
                        || old_scope != task.reuse_scope
                        || run.context.dependencies.as_ref().map(|d| &d.common)
                            != context.dependencies.as_ref().map(|d| &d.common))
                {
                    Reason::WorkspaceChanged
                } else if serde_json::to_vec(&run.plan.checks[i].runner)?
                    != serde_json::to_vec(&task.runner)?
                {
                    Reason::RunnerChanged
                } else if !changed_packages.is_empty() {
                    Reason::DependencyChanged
                } else if run.receipts[i].fingerprint != context.check_digest(task)? {
                    Reason::InputsChanged
                } else if run.bundle.records[i].result != EvidenceResult::Supports {
                    Reason::Retry
                } else {
                    Reason::Reusable
                }
            } else {
                Reason::New
            };
            Ok(Decision {
                claim: &task.claim,
                obligation: &task.obligation,
                scope: &task.scope,
                verifier: &task.verifier,
                method: task.runner.method(),
                dependencies,
                changed_packages,
                reason,
                shared_with: shared.source(task, reason, index)?,
                index: old.map(|(_, i)| i).filter(|_| reason == Reason::Reusable),
            })
        })
        .collect()
}

pub(super) fn show(
    rows: &[Decision<'_>],
    output: &OutputArgs,
    stdout: &mut impl Write,
) -> Result<ExitCode> {
    if output.json {
        crate::write_json(stdout, &rows, output.pretty)?;
    } else {
        for decision in rows {
            writeln!(
                stdout,
                "- {} / {} / {} · {} · {} · {:?}{}",
                decision.claim,
                decision.obligation,
                decision.scope,
                decision.method,
                decision.verifier,
                decision.reason,
                if decision.changed_packages.is_empty() {
                    String::new()
                } else {
                    format!(" ({})", decision.changed_packages.join(", "))
                }
            )?;
        }
    }
    Ok(ExitCode::SUCCESS)
}
