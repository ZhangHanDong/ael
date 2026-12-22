//! Join immutable run records, the current acceptance inventory and the
//! incremental scheduler. A successful comparison is never a release gate.
use std::collections::{BTreeMap, BTreeSet};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use ael_engine::{DiffTarget, Engine, EngineConfig, GitRev};
use ael_model::assurance::diff::{
    CheckIdentity, ComparisonMode, EvidenceDiff, EvidencePoint, ExecutionDetail, GraphComparison,
};
use ael_model::assurance::{AssuranceReport, EvidenceResult};
use anyhow::{Context, Result, ensure};
use clap::Args;

use super::history::{self, Run};
use super::plan::{BuildContext, Plan, Task};
use super::{assessment, audit, incremental, intent, invalid, trust};
use crate::{OutputArgs, assurance};

#[derive(Args)]
pub(crate) struct DiffArgs {
    /// Completed source run. Logs and receipts are verified before comparison.
    #[arg(long)]
    from: PathBuf,
    /// Compare two saved runs without loading the checkout or probing tools.
    #[arg(long, required_unless_present = "plan", conflicts_with = "plan")]
    to: Option<PathBuf>,
    /// Compare with this trusted plan in the current checkout. May probe build tools.
    #[arg(long, required_unless_present = "to")]
    plan: Option<PathBuf>,
    /// Base for structural and read-only checks in workspace mode.
    #[arg(long, env = "AEL_BASE")]
    base: Option<GitRev>,
    /// Also compare this explicit Git base with the working tree.
    #[arg(long, requires = "plan")]
    graph_base: Option<GitRev>,
    /// Include a separately reviewed checklist in the workspace audit.
    #[arg(long, requires = "plan")]
    expect: Option<PathBuf>,
    /// Compare the current selection to this source register.
    #[arg(long, requires = "plan")]
    intents: Option<PathBuf>,
    /// Reject missing or changed commitments against this prior register.
    #[arg(long, requires = "intents")]
    baseline: Option<PathBuf>,
    /// Require complete coverage when assessing the current workspace.
    #[arg(long, requires = "plan")]
    require_complete: bool,
    /// Require an external version 1 policy and two signatures on each input archive.
    #[arg(long)]
    trust: Option<PathBuf>,
    #[command(flatten)]
    output: OutputArgs,
}

impl Task {
    pub(super) fn identity(&self) -> CheckIdentity {
        CheckIdentity {
            claim: self.claim.clone(),
            obligation: self.obligation.clone(),
            scope: self.scope.clone(),
            verifier: self.verifier.clone(),
            method: self.runner.method().into(),
        }
    }
}

fn read(root: &Path, path: &Path, trust: Option<&Path>) -> Result<Run> {
    let mut run = history::open(path)?;
    if let Some(policy) = trust {
        trust::Authority {
            policy: policy.into(),
            signatures: None,
            independent: true,
            intents: None,
        }
        .authenticate(root, path, &mut run)?;
    }
    Ok(run)
}

impl Run {
    pub(super) fn replay(&self) -> Result<AssuranceReport> {
        // Never use report.json to infer a historical pass. Re-evaluate the
        // archived inventory with records already classified from the logs.
        let mut report = self
            .inventory
            .replay(vec![self.bundle.clone()])
            .map_err(anyhow::Error::msg)?;
        report.passed &= self
            .bundle
            .records
            .iter()
            .all(|r| r.result == EvidenceResult::Supports);
        ensure!(
            self.plan.checks.iter().all(|t| t.matches(&report)),
            "selection outside saved declarations"
        );
        ensure!(
            selection(&self.plan).len() == self.plan.checks.len(),
            "duplicate saved selection"
        );
        Ok(report)
    }
}

fn selection(plan: &Plan) -> BTreeSet<CheckIdentity> {
    plan.checks.iter().map(Task::identity).collect()
}

fn point(side: &mut EvidencePoint, context: &BuildContext) -> Result<()> {
    side.workspace.clone_from(&context.workspace);
    side.platform.clone_from(&context.platform);
    side.plan.clone_from(&context.plan);
    side.toolchain = context.toolchain()?;
    Ok(())
}

pub(super) fn recorded_point(side: &mut EvidencePoint, run: &Run) -> Result<()> {
    point(side, &run.context)?;
    if let Some(capture) = &run.capture {
        side.commit.clone_from(&capture.commit);
        side.dirty = capture.dirty;
        side.collected_at = Some(capture.collected_at);
    }
    Ok(())
}

fn shared(plan: &Plan, index: Option<usize>) -> Option<CheckIdentity> {
    index.map(|i| plan.checks[i].identity())
}

pub(super) fn compare_runs(previous: &Run, next: &Run) -> Result<EvidenceDiff> {
    let before = previous.replay()?;
    let after = next.replay()?;
    let mut result = compare_recorded(&before, &selection(&previous.plan), next, &after)?;
    recorded_point(&mut result.from, previous)?;
    Ok(result)
}

pub(super) fn compare_recorded(
    before: &AssuranceReport,
    selected: &BTreeSet<CheckIdentity>,
    next: &Run,
    after: &AssuranceReport,
) -> Result<EvidenceDiff> {
    let details = next
        .plan
        .checks
        .iter()
        .zip(&next.receipts)
        .map(|(task, record)| {
            (
                task.identity(),
                ExecutionDetail {
                    reason: record.reason,
                    shared_with: shared(&next.plan, record.shared_with),
                    executed_at_revision: Some(record.executed_at_revision.clone()),
                    changed_packages: vec![],
                },
            )
        })
        .collect();
    let mut result = EvidenceDiff::between(before, after, ComparisonMode::Runs, selected, details);
    recorded_point(&mut result.to, next)?;
    Ok(result)
}

pub(super) fn compare_workspace(
    prior: &Run,
    current: &AssuranceReport,
    plan: &Plan,
    context: &BuildContext,
) -> Result<EvidenceDiff> {
    let before = prior.replay()?;
    let decisions = incremental::decisions(plan, context, Some(prior))?;
    let mut details = BTreeMap::new();
    for (task, d) in plan.checks.iter().zip(decisions) {
        details.insert(
            task.identity(),
            ExecutionDetail {
                reason: d.reason,
                shared_with: shared(plan, d.shared_with),
                // A workspace comparison is a forecast, not a new receipt.
                executed_at_revision: None,
                changed_packages: d.changed_packages,
            },
        );
    }
    let mut result = EvidenceDiff::between(
        &before,
        current,
        ComparisonMode::Workspace,
        &selection(&prior.plan),
        details,
    );
    recorded_point(&mut result.from, prior)?;
    point(&mut result.to, context)?;
    Ok(result)
}

fn render(diff: &EvidenceDiff, output: &OutputArgs, out: &mut impl Write) -> Result<ExitCode> {
    if output.json {
        crate::write_json(out, diff, output.pretty)?;
    } else {
        let counts = &diff.totals;
        let scope = |side: &EvidencePoint| {
            format!(
                "{}/{}",
                side.coverage.supported_scopes, side.coverage.scopes
            )
        };
        writeln!(out, "# Evidence comparison · {:?}", diff.mode)?;
        writeln!(
            out,
            "Cases {} → {} · known limits {} → {} · {} critical gaps · {} stale records",
            scope(&diff.from),
            scope(&diff.to),
            diff.from.declared_gaps,
            diff.to.declared_gaps,
            diff.to.coverage.critical_gaps,
            diff.to.coverage.stale_records
        )?;
        writeln!(
            out,
            "Claims +{} −{} · cases +{} −{} · {} missing selections · {} removed selections · {} undeclared selections",
            counts.added_claims,
            counts.removed_claims,
            counts.added_scopes,
            counts.removed_scopes,
            counts.missing_selections,
            counts.removed_selections,
            counts.undeclared_selections
        )?;
        let label = if diff.mode == ComparisonMode::Workspace {
            "Forecast"
        } else {
            "Recorded"
        };
        writeln!(
            out,
            "{label} · reuse {} · shared {} · execute {}",
            counts.reused, counts.shared, counts.executions
        )?;
        writeln!(
            out,
            "Evidence passed {} · audit {:?} · intent {:?} · independent approval {:?}",
            diff.to.passed, diff.audit_passed, diff.intent_passed, diff.to.independent_approval
        )?;
        for item in &diff.changes {
            writeln!(
                out,
                "- {} / {} · {:?}",
                item.claim,
                item.obligation.as_deref().unwrap_or("claim"),
                item.change
            )?;
        }
        for row in &diff.checks {
            if row.disposition != ael_model::assurance::diff::CheckDisposition::VerifiedWithinScope
            {
                writeln!(
                    out,
                    "- {} / {} / {} / {} · {:?}",
                    row.check.claim,
                    row.check.obligation,
                    row.check.scope,
                    row.check.verifier,
                    row.disposition
                )?;
            }
        }
    }
    // Missing selections and failed intent audits are actionable even if all
    // remaining checks are reusable. Historical comparison never signs a release.
    Ok(crate::exit_from_bool(
        diff.audit_passed != Some(false) && diff.intent_passed != Some(false),
    ))
}

pub(super) fn run(root: &Path, args: DiffArgs, stdout: &mut impl Write) -> Result<ExitCode> {
    let trust = args.trust.as_deref();
    let prior = read(root, &args.from, trust).map_err(invalid)?;
    let approved = trust.map(|_| true);
    if let Some(to) = &args.to {
        let next = read(root, to, trust).map_err(invalid)?;
        let mut diff = compare_runs(&prior, &next).map_err(invalid)?;
        diff.from.independent_approval = approved;
        diff.to.independent_approval = approved;
        return render(&diff, &args.output, stdout);
    }

    let mut engine = Engine::new(EngineConfig::new(root).with_base(args.base.clone()))?;
    let preflight = engine.assurance("", vec![], args.require_complete)?;
    let Some(declared) = assessment(&preflight) else {
        return assurance::emit(&preflight, &args.output, stdout);
    };
    let plan_path = args.plan.as_deref().context("specify --to or --plan")?;
    let external_inputs = || -> Result<Vec<_>> {
        [&args.expect, &args.intents, &args.baseline]
            .into_iter()
            .flatten()
            .map(|p| Ok(super::plan::digest(&std::fs::read(p)?)))
            .collect()
    };
    let expected = external_inputs().map_err(invalid)?;
    let plan: Plan = history::load(plan_path).map_err(invalid)?;
    let audit =
        audit::inspect(&engine, declared, &plan, args.expect.as_deref(), None).map_err(invalid)?;
    let intent_passed = if let Some(path) = &args.intents {
        let register = intent::Register::load(path).map_err(invalid)?;
        let baseline = args
            .baseline
            .as_deref()
            .map(intent::Register::load)
            .transpose()
            .map_err(invalid)?;
        Some(
            intent::inspect(&engine, declared, &plan, &register, baseline.as_ref())
                .map_err(invalid)?
                .passed,
        )
    } else {
        None
    };
    let graph = if let Some(base) = &args.graph_base {
        let report = engine.diff(base, &DiffTarget::Worktree)?;
        Some(GraphComparison {
            base: report.base.to_string(),
            diff: report.diff,
            verifier_or_signature_drift: report.drift_findings.len(),
            pin_changes: report.pinned_changes.len(),
            gap_changes: report.gap_changes.len(),
        })
    } else {
        None
    };

    let context = plan.context(&engine, &declared.revision).map_err(invalid)?;
    let mut fresh = Engine::new(EngineConfig::new(root).with_base(args.base))?;
    let evaluated = fresh.assurance(
        &context.fingerprint()?,
        vec![prior.bundle.clone()],
        args.require_complete,
    )?;
    let Some(current) = assessment(&evaluated) else {
        return assurance::emit(&evaluated, &args.output, stdout);
    };
    let observed = fresh.assurance_sources()?.revision;
    let checked: Plan = history::load(plan_path).map_err(invalid)?;
    if observed != declared.revision
        || external_inputs().map_err(invalid)? != expected
        || checked.context(&fresh, &observed).map_err(invalid)? != context
    {
        return Err(invalid("inputs changed during comparison"));
    }
    let mut diff = compare_workspace(&prior, current, &plan, &context).map_err(invalid)?;
    let git = fresh.git_state();
    diff.to.dirty = git.head.as_ref().map(|_| git.dirty);
    diff.to.commit = git.head;
    diff.from.independent_approval = approved;
    diff.graph = graph;
    diff.audit_passed = Some(audit.passed);
    diff.intent_passed = intent_passed;
    render(&diff, &args.output, stdout)
}
