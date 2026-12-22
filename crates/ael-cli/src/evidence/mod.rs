//! Explicit evidence production, separate from the read-only assessment path.

mod adapter;
mod advanced;
mod audit;
pub(crate) mod delivery;
mod dependencies;
mod diff;
mod history;
mod incremental;
mod intent;
mod plan;
mod trust;
mod workspace;

use std::collections::BTreeMap;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use ael_engine::{CheckReport, Engine, EngineConfig, EngineError, GitRev};
use ael_model::assurance::{AssuranceReport, EvidenceBundle, EvidenceResult};
use anyhow::{Context, Result};
use clap::{Args, Subcommand};

use crate::{OutputArgs, assurance};
use plan::Plan;

#[derive(Subcommand)]
pub(crate) enum Action {
    /// Compare two archived runs or assess one run against a trusted workspace plan.
    Diff(Box<diff::DiffArgs>),
    /// Trace critical checks to source commitments and flag changes from a reviewed baseline.
    Intent {
        /// Selection of runners to check. No runner is executed.
        #[arg(long)]
        plan: PathBuf,
        /// Version 1 register of source commitments, forbidden outcomes and expectations.
        #[arg(long)]
        intents: PathBuf,
        /// Compare against a separately held register. Removed or changed commitments block.
        #[arg(long)]
        baseline: Option<PathBuf>,
        #[command(flatten)]
        options: Options,
    },
    /// Find uncovered obligations, repeated selectors and missing intent before executing tests.
    Audit {
        /// Runner selection to compare with the current declarations.
        #[arg(long)]
        plan: PathBuf,
        /// Separately maintained commitments that must survive spec and plan edits.
        #[arg(long)]
        expect: Option<PathBuf>,
        /// Restrict this static comparison to a single claim.
        #[arg(long)]
        claim: Option<String>,
        #[command(flatten)]
        options: Options,
    },
    /// Execute a trusted local plan and retain logs, observations and the gate report.
    ///
    /// Running project builds and tests executes code. Only use this explicit command
    /// with a reviewed plan and a trusted checkout. The default assessment runs no tools.
    Collect {
        /// Reviewed JSON selection of checks and runner settings.
        #[arg(long)]
        plan: PathBuf,
        /// New directory outside indexed inputs. Runs in .cache/assurance/NAME
        /// or .cache/assurance/NAME/evidence publish a local Workbench snapshot.
        #[arg(long)]
        out: PathBuf,
        /// Revalidate a prior trusted run. Execute new, changed and unsupported checks.
        #[arg(long)]
        reuse: Option<PathBuf>,
        /// Require two detached signatures on the prior run before taking a cache hit.
        #[arg(long, requires = "reuse")]
        trust: Option<PathBuf>,
        /// Look for producer.sig and reviewer.sig here instead of in the prior run.
        #[arg(long, requires = "trust")]
        signatures: Option<PathBuf>,
        #[command(flatten)]
        options: Options,
    },
    /// Explain which checks would run after changes, without executing the plan.
    Impact {
        /// The new selection of checks.
        #[arg(long)]
        plan: PathBuf,
        /// Previously collected run.
        #[arg(long)]
        from: PathBuf,
        /// Require two signatures on the prior run using an external policy.
        #[arg(long)]
        trust: Option<PathBuf>,
        /// Detached signature directory for the prior run.
        #[arg(long, requires = "trust")]
        signatures: Option<PathBuf>,
        #[command(flatten)]
        options: Options,
    },
    /// List and validate saved observations in child directories without evaluating the checkout.
    History {
        /// Directory containing run directories.
        directory: PathBuf,
        #[command(flatten)]
        output: OutputArgs,
    },
    /// Print an exact JSON statement for a producer or reviewer to inspect and sign externally.
    Statement {
        /// A completed evidence directory.
        run: PathBuf,
        /// Signatures are not interchangeable across roles.
        #[arg(long)]
        role: trust::Role,
        /// Produce a version 2 statement binding this exact intent register.
        #[arg(long)]
        intents: Option<PathBuf>,
    },
    /// Verify stored artifact hashes and replay a run against this checkout.
    Verify {
        /// A directory created by collect.
        run: PathBuf,
        /// Operator-provided public keys. Require producer.sig and, when configured, reviewer.sig.
        #[arg(long)]
        trust: Option<PathBuf>,
        /// Read detached signatures from a separate directory.
        #[arg(long, requires = "trust")]
        signatures: Option<PathBuf>,
        #[command(flatten)]
        options: Options,
    },
    /// Require a complete current run, the approved plan and two independent signatures.
    ///
    /// The policy must be supplied outside both the checkout and the run. No signing
    /// keys are read. A successful ordinary verification does not grant this approval.
    Gate {
        /// Previously collected evidence.
        run: PathBuf,
        /// Reviewed plan supplied separately from the run.
        #[arg(long)]
        plan: PathBuf,
        /// Also require the approved intent checklist to match the signed selection.
        #[arg(long)]
        expect: Option<PathBuf>,
        /// Require version 2 signatures over an external register and an external plan.
        #[arg(long)]
        intents: Option<PathBuf>,
        /// External policy with distinct Ed25519 producer and reviewer keys.
        #[arg(long)]
        trust: PathBuf,
        /// Read producer.sig and reviewer.sig here. Defaults to the run directory.
        #[arg(long)]
        signatures: Option<PathBuf>,
        /// Base for read-only and drift checks.
        #[arg(long, env = "AEL_BASE", value_name = "REV")]
        base: Option<GitRev>,
        #[command(flatten)]
        output: OutputArgs,
    },
}

#[derive(Args)]
pub(crate) struct Options {
    /// Fail on any missing claim plan or unsupported scope.
    #[arg(long)]
    require_complete: bool,
    /// Base for read-only and drift checks.
    #[arg(long, env = "AEL_BASE", value_name = "REV")]
    base: Option<GitRev>,
    #[command(flatten)]
    output: OutputArgs,
}

fn invalid(message: impl std::fmt::Display) -> anyhow::Error {
    // Keep the input path and the underlying cause when converting an anyhow error.
    EngineError::InvalidInput(format!("{message:#}")).into()
}

fn evaluate(
    root: &Path,
    options: &Options,
    context: &str,
    bundles: Vec<EvidenceBundle>,
) -> Result<CheckReport> {
    let mut engine = Engine::new(EngineConfig::new(root).with_base(options.base.clone()))?;
    Ok(engine.assurance(context, bundles, options.require_complete)?)
}

fn assessment(report: &CheckReport) -> Option<&AssuranceReport> {
    report.evaluated().and_then(|r| r.assurance.as_ref())
}

fn collect(
    root: &Path,
    directory: &Path,
    plan: &Plan,
    initial: &CheckReport,
    context: &plan::BuildContext,
    prior: Option<&history::Run>,
) -> Result<EvidenceBundle> {
    let before = assessment(initial).context("missing initial assessment")?;
    let decisions = incremental::decisions(plan, context, prior)?;
    history::start(root, directory, plan, context, initial)?;
    let mut records = Vec::new();
    let mut receipts = Vec::new();
    let mut shared = BTreeMap::new();
    for (index, (task, decision)) in plan.checks.iter().zip(decisions).enumerate() {
        let fresh;
        let (log, origin) = if let Some((run, i)) = prior.zip(decision.index) {
            (&run.logs[i], &run.receipts[i].executed_at_revision)
        } else if let Some(i) = decision.shared_with {
            (
                shared.get(&i).context("missing shared execution")?,
                &before.revision,
            )
        } else if task.share_execution {
            shared.insert(index, task.runner.execute(root)?);
            (&shared[&index], &before.revision)
        } else {
            fresh = task.runner.execute(root)?;
            (&fresh, &before.revision)
        };
        let result = task.runner.classify(&task.verifier, log)?;
        let artifact = history::store_log(directory, log)?;
        if result != EvidenceResult::Supports {
            eprintln!(
                "No supporting result for {} / {} / {}. See {}",
                task.claim,
                task.obligation,
                task.scope,
                directory.join(&artifact).display()
            );
        }
        receipts.push(incremental::Receipt {
            fingerprint: context.check_digest(task)?,
            reason: decision.reason,
            shared_with: decision.shared_with,
            executed_at_revision: origin.clone(),
        });
        records.push(task.record(artifact, result, log));
    }
    history::save(&directory.join("receipts.json"), &receipts)?;
    Ok(EvidenceBundle {
        version: 1,
        revision: before.revision.clone(),
        records,
    })
}

pub(crate) fn run(root: &Path, action: Action, stdout: &mut impl Write) -> Result<ExitCode> {
    let root = root.canonicalize()?;
    let mut authority;
    let mut intent_file = None;
    let mut approved_plan = None;
    let mut expectations = None;
    let independent = |policy, signatures| trust::Authority {
        policy,
        signatures,
        independent: true,
        intents: None,
    };
    let (options, plan_file, out, previous) = match action {
        Action::Diff(args) => return diff::run(&root, *args, stdout),
        Action::Intent {
            plan,
            intents,
            baseline,
            options,
        } => {
            return intent::run(&root, &plan, &intents, baseline.as_deref(), options, stdout);
        }
        Action::Audit {
            plan,
            expect,
            claim,
            options,
        } => {
            return audit::run(
                &root,
                &plan,
                expect.as_deref(),
                claim.as_deref(),
                options,
                stdout,
            );
        }
        Action::Statement { run, role, intents } => {
            let prior = history::open(&run).map_err(invalid)?;
            let register = intents
                .as_deref()
                .map(intent::Register::load)
                .transpose()
                .map_err(invalid)?;
            stdout.write_all(&trust::statement(&prior, role, register.as_ref())?)?;
            return Ok(ExitCode::SUCCESS);
        }
        Action::History { directory, output } => {
            return history::list(&directory, &output, stdout).map_err(invalid);
        }
        Action::Collect {
            plan,
            out,
            options,
            reuse,
            trust,
            signatures,
        } => {
            authority = trust.map(|policy| independent(policy, signatures));
            (options, Some(plan), Some(out), reuse)
        }
        Action::Impact {
            plan,
            from,
            options,
            trust,
            signatures,
        } => {
            authority = trust.map(|policy| independent(policy, signatures));
            (options, Some(plan), None, Some(from))
        }
        Action::Verify {
            run,
            options,
            trust,
            signatures,
        } => {
            authority = trust.map(|policy| trust::Authority {
                policy,
                signatures,
                independent: false,
                intents: None,
            });
            (options, None, None, Some(run))
        }
        Action::Gate {
            run,
            plan,
            expect,
            intents,
            trust,
            signatures,
            base,
            output,
        } => {
            authority = Some(independent(trust, signatures));
            approved_plan = Some(plan);
            intent_file = intents;
            expectations = expect;
            (
                Options {
                    require_complete: true,
                    base,
                    output,
                },
                None,
                None,
                Some(run),
            )
        }
    };
    let managed = out
        .as_deref()
        .map(|directory| delivery::Attempt::begin(&root, directory))
        .transpose()
        .map_err(invalid)?
        .flatten();
    // Do not start a test, or even probe a toolchain, if structural checks block.
    let mut engine = Engine::new(EngineConfig::new(&root).with_base(options.base.clone()))?;
    let preflight = engine.assurance("", vec![], options.require_complete)?;
    let Some(declared) = assessment(&preflight) else {
        return assurance::emit(&preflight, &options.output, stdout);
    };
    // Validate the exact bytes in memory before any reuse decision or tool probe.
    // collect() only copies verified logs and origin revisions. It creates new,
    // unsigned observations even when the previous run was fully endorsed.
    let previous = previous
        .as_deref()
        .map(|path| -> Result<_> {
            let mut saved = history::open(path)?;
            if let Some(expected) = &approved_plan {
                let run = path.canonicalize()?;
                let approved = expected.canonicalize().with_context(|| {
                    format!("cannot locate approved plan at {}", expected.display())
                })?;
                anyhow::ensure!(
                    !approved.starts_with(&run),
                    "supply the approved plan separately from the run"
                );
                if let Some(file) = &intent_file {
                    let register = file.canonicalize().with_context(|| format!("cannot locate intent register at {}",file.display()))?;
                    anyhow::ensure!(
                        !approved.starts_with(&root) && !register.starts_with(&root) && !register.starts_with(&run),
                        "version 2 requires the plan and intent register outside the checkout and the run"
                    );
                    // Hold a single parsed register for both signature checks and the audit.
                    authority.as_mut().context("missing authority")?.intents = Some(intent::Register::load(file)?);
                }
                let reviewed: Plan = history::load(expected)?;
                anyhow::ensure!(
                    serde_json::to_vec(&reviewed)? == serde_json::to_vec(&saved.plan)?,
                    "signed selection does not match the approved plan"
                );
                if let Some(checklist) = &expectations {
                    let approved = checklist.canonicalize().with_context(|| {
                        format!(
                            "cannot locate approved checklist at {}",
                            checklist.display()
                        )
                    })?;
                    anyhow::ensure!(
                        !approved.starts_with(&run),
                        "supply the approved checklist separately from the run"
                    );
                }
            }
            if let Some(authority) = &authority {
                authority.authenticate(&root, path, &mut saved)?;
            }
            Ok(saved)
        })
        .transpose()
        .map_err(invalid)?;
    let next: Option<Plan> = plan_file
        .as_deref()
        .map(history::load)
        .transpose()
        .map_err(invalid)?;
    let plan = next
        .as_ref()
        .or_else(|| previous.as_ref().map(|run| &run.plan))
        .context("missing collection plan")?;
    plan.validate(&root, declared).map_err(invalid)?;
    if let Some(register) = authority.as_ref().and_then(|a| a.intents.as_ref()) {
        let trace = intent::inspect(&engine, declared, plan, register, None).map_err(invalid)?;
        if !trace.passed {
            return trace.emit(&options.output, stdout);
        }
    }
    if let Some(path) = expectations.as_deref() {
        let audit = audit::inspect(&engine, declared, plan, Some(path), None).map_err(invalid)?;
        if !audit.passed {
            return audit.emit(&options.output, stdout);
        }
    }
    let context = plan.context(&engine, &declared.revision).map_err(invalid)?;
    let digest = context.fingerprint()?;
    let initial = engine.assurance(&digest, vec![], options.require_complete)?;
    let Some(before) = assessment(&initial) else {
        return assurance::emit(&initial, &options.output, stdout);
    };
    // The tool probes above may have overlapped an edit. Never combine an old
    // dependency snapshot or approved checklist with new declarations or sources.
    if engine.assurance_sources()?.revision != declared.revision {
        return Err(invalid("workspace changed while preparing the plan"));
    }
    plan.validate(&root, before).map_err(invalid)?;
    if out.is_none() && next.is_some() {
        let decisions = incremental::decisions(plan, &context, previous.as_ref())?;
        return incremental::show(&decisions, &options.output, stdout);
    }
    let checkout = out.as_ref().map(|_| engine.git_state());
    let bundle = if let Some(directory) = &out {
        let current = collect(
            &root,
            directory,
            plan,
            &initial,
            &context,
            previous.as_ref(),
        )
        .map_err(invalid)?;
        let actual: Plan =
            history::load(plan_file.as_deref().context("missing plan file")?).map_err(invalid)?;
        if serde_json::to_vec(plan)? != serde_json::to_vec(&actual)?
            || actual
                .context(&engine, &context.workspace)
                .map_err(invalid)?
                != context
        {
            return Err(invalid(
                "build inputs changed during collection; discard this run",
            ));
        }
        current
    } else {
        let saved = previous.context("missing verified run")?;
        if saved.inventory.revision == before.revision && saved.inventory.claims != before.claims {
            return Err(invalid("stored declarations differ from this revision"));
        }
        saved.bundle
    };
    let complete = bundle
        .records
        .iter()
        .all(|r| r.result == EvidenceResult::Supports);
    // A fresh engine re-reads the spec, lock and test bodies, including edits made by a test.
    let mut report = evaluate(&root, &options, &digest, vec![bundle.clone()])?;
    // Collection and replay also promise that every selected runner succeeded.
    // Keep the persisted verdict, CLI JSON and exit status in agreement even
    // when only a non-critical check failed to supply an observation.
    if !complete
        && let ael_engine::CheckOutcome::Evaluated(eval) = &mut report.outcome
        && let Some(assurance) = &mut eval.assurance
    {
        assurance.passed = false;
    }
    if let Some(directory) = &out
        && let Some(after) = assessment(&report)
    {
        if after.revision != before.revision {
            return Err(invalid(
                "workspace changed during collection; discard this run",
            ));
        }
        let metadata = history::Capture::record(
            &after.revision,
            checkout.as_ref().context("missing capture origin")?,
            &engine.git_state(),
        )?;
        history::save(&directory.join("capture.json"), &metadata)?;
        history::save(&directory.join("report.json"), &report)?;
        // Publish the input bundle last. Incomplete directories are never replayable.
        history::save(&directory.join("evidence.json"), &bundle).context("publishing evidence")?;
        if let Some(managed) = managed {
            managed
                .complete(
                    directory,
                    plan_file.as_deref().context("missing plan file")?,
                    after,
                )
                .map_err(invalid)?;
        }
    }
    assurance::emit(&report, &options.output, stdout)
}
