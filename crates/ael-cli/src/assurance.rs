//! Evidence is read by the invoking client. Neither paths nor artifacts cross the daemon socket.

use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use ael_engine::{CheckReport, Engine, EngineConfig, EngineError, GitRev};
use ael_model::assurance::EvidenceBundle;
use anyhow::Result;
use clap::Args;

use crate::{OutputArgs, SPEC_CHANGE_EXIT_CODE, exit_from_bool, render, write_json, write_report};

/// Assess evidence for each declared obligation. Also available as `ael assurance`.
///
/// Runs the structural check first. Prints the current revision for producers, required
/// cases, missing evidence and counterexamples. Only the collect subcommand executes project checks.
/// Exit 1 for no supported cases, critical gaps, counterexamples or conflicting results.
#[derive(Args)]
#[command(args_conflicts_with_subcommands = true)]
pub(crate) struct AssuranceArgs {
    #[command(subcommand)]
    action: Option<crate::evidence::Action>,
    /// Print the JSON Schema for input bundles without loading a workspace.
    #[arg(long, conflicts_with_all = ["evidence", "context", "require_complete"])]
    evidence_schema: bool,
    /// Version 1 JSON evidence bundle. Repeat to combine producers. Use '-' once for stdin.
    #[arg(long, value_name = "FILE")]
    evidence: Vec<PathBuf>,
    /// Include a toolchain, dependency or configuration digest in the current revision.
    #[arg(
        long,
        value_name = "DIGEST",
        default_value = "",
        hide_default_value = true
    )]
    context: String,
    /// Also fail on claims without obligations or any missing or inconclusive case.
    #[arg(long)]
    require_complete: bool,
    /// Base revision for the ordinary read-only and drift checks.
    #[arg(long, env = "AEL_BASE", value_name = "REV")]
    base: Option<GitRev>,
    #[command(flatten)]
    output: OutputArgs,
}

fn read_bundles(paths: &[PathBuf]) -> Result<Vec<EvidenceBundle>> {
    let mut used_stdin = false;
    let mut bundles = Vec::new();
    for path in paths {
        let bundle = if path == Path::new("-") {
            if used_stdin {
                return Err(EngineError::InvalidInput(
                    "can only read evidence from stdin once".into(),
                )
                .into());
            }
            used_stdin = true;
            serde_json::from_reader(io::stdin().lock())
        } else {
            let file = std::fs::File::open(path).map_err(|err| {
                EngineError::InvalidInput(format!("opening evidence {}: {err}", path.display()))
            })?;
            serde_json::from_reader(io::BufReader::new(file))
        }
        .map_err(|err| {
            EngineError::InvalidInput(format!("invalid evidence {}: {err}", path.display()))
        })?;
        bundles.push(bundle);
    }
    Ok(bundles)
}

pub(crate) fn run(root: &Path, args: AssuranceArgs, out: &mut impl Write) -> Result<ExitCode> {
    if let Some(action) = args.action {
        return crate::evidence::run(root, action, out);
    }
    if args.evidence_schema {
        let schema = ael_engine::schema::json_schema_for::<EvidenceBundle>();
        write_json(out, &schema, args.output.pretty)?;
        return Ok(ExitCode::SUCCESS);
    }
    let mut engine = Engine::new(EngineConfig::new(root).with_base(args.base))?;
    let bundles = read_bundles(&args.evidence)?;
    let report = engine.assurance(&args.context, bundles, args.require_complete)?;
    emit(&report, &args.output, out)
}

pub(crate) fn emit(
    report: &CheckReport,
    output: &OutputArgs,
    out: &mut impl Write,
) -> Result<ExitCode> {
    write_report(out, output.json, output.pretty, report, || {
        render::check(report)
    })?;
    Ok(if report.is_readonly_spec_violation() {
        ExitCode::from(SPEC_CHANGE_EXIT_CODE)
    } else {
        exit_from_bool(report.passed())
    })
}
