//! Content-addressed local run storage. Integrity checks are separate from signer trust.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;

use super::incremental::{Reason, Receipt, SharedRuns};
use ael_engine::CheckReport;
use ael_model::assurance::{EvidenceBundle, EvidenceResult};
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize, de::DeserializeOwned};

use super::adapter::Log;
use super::plan::{BuildContext, Plan, digest};

pub(super) fn load<T: DeserializeOwned>(path: &Path) -> Result<T> {
    ensure!(
        path.symlink_metadata()?.is_file(),
        "expected a regular file: {}",
        path.display()
    );
    serde_json::from_slice(&fs::read(path)?).with_context(|| format!("reading {}", path.display()))
}

pub(super) fn save(path: &Path, value: &impl Serialize) -> Result<()> {
    let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
    serde_json::to_writer_pretty(&mut file, value)?;
    writeln!(file)?;
    Ok(())
}

pub(super) fn start(
    root: &Path,
    out: &Path,
    plan: &Plan,
    context: &BuildContext,
    initial: &CheckReport,
) -> Result<()> {
    let parent = out
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."))
        .canonicalize()?;
    ensure!(
        !parent.starts_with(root.join(".ael")),
        "evidence must be outside .ael/"
    );
    fs::create_dir(out)
        .with_context(|| format!("expected a new report directory: {}", out.display()))?;
    save(&out.join("plan.json"), plan)?;
    save(&out.join("context.json"), context)?;
    save(&out.join("before.json"), initial)?;
    Ok(())
}

pub(super) fn store_log(out: &Path, log: &Log) -> Result<String> {
    let bytes = serde_json::to_vec(log)?;
    let name = format!("{}.log", digest(&bytes));
    let path = out.join(&name);
    if path.exists() {
        ensure!(
            path.symlink_metadata()?.is_file() && fs::read(&path)? == bytes,
            "log digest mismatch"
        );
    } else {
        OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(path)?
            .write_all(&bytes)?;
    }
    Ok(name)
}

/// Informational provenance only. Neither a signing statement nor an input to
/// assess(), verify or reuse. Pre-existing archives deliberately have no value.
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Capture {
    revision: String,
    pub commit: Option<String>,
    pub dirty: Option<bool>,
    pub collected_at: u64,
}

impl Capture {
    pub fn record(
        revision: &str,
        before: &ael_engine::GitState,
        after: &ael_engine::GitState,
    ) -> Result<Self> {
        let commit = before.head.clone().filter(|_| before.head == after.head);
        Ok(Self {
            revision: revision.into(),
            dirty: commit.as_ref().map(|_| before.dirty || after.dirty),
            commit,
            collected_at: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)?
                .as_secs(),
        })
    }

    fn read(out: &Path, revision: &str) -> Option<Self> {
        let path = out.join("capture.json");
        if path.symlink_metadata().ok()?.len() > 1024 {
            return None;
        }
        let data: Self = load(&path).ok()?;
        (data.revision == revision
            && data.commit.as_ref().is_none_or(|s| {
                matches!(s.len(), 40 | 64) && s.bytes().all(|b| b.is_ascii_hexdigit())
            }))
        .then_some(data)
    }
}

pub(super) struct Run {
    pub capture: Option<Capture>,
    pub inventory: ael_model::assurance::AssuranceReport,
    pub plan: Plan,
    pub bundle: EvidenceBundle,
    pub context: BuildContext,
    pub receipts: Vec<Receipt>,
    pub logs: Vec<Log>,
}

pub(super) fn open(out: &Path) -> Result<Run> {
    ensure!(out.symlink_metadata()?.is_dir(), "expected a run directory");
    let plan: Plan = load(&out.join("plan.json"))?;
    let receipts: Vec<Receipt> = load(&out.join("receipts.json"))?;
    let mut logs = Vec::new();
    let bundle: EvidenceBundle = load(&out.join("evidence.json"))?;
    let before: CheckReport = load(&out.join("before.json"))?;
    let frozen: BuildContext = load(&out.join("context.json"))?;
    let initial = super::assessment(&before).context("missing initial assessment")?;
    ensure!(
        initial.context == frozen.fingerprint()?
            && frozen.plan == digest(&serde_json::to_vec(&plan)?)
            && initial.revision == bundle.revision,
        "context, plan or revision mismatch"
    );
    ensure!(
        bundle.version == 1
            && plan.version == 1
            && !plan.checks.is_empty()
            && plan.checks.len() == bundle.records.len()
            && receipts.len() == bundle.records.len(),
        "incomplete collection"
    );
    let mut shared = SharedRuns::default();
    for ((task, record), receipt) in plan.checks.iter().zip(&bundle.records).zip(&receipts) {
        let source = shared.source(task, receipt.reason, logs.len())?;
        ensure!(
            receipt.shared_with == source
                && source.is_none_or(|i| bundle.records[i].artifact == record.artifact),
            "inconsistent shared execution"
        );
        ensure!(
            receipt.fingerprint == frozen.check_digest(task)?
                && if receipt.reason == Reason::Reusable {
                    record.result == EvidenceResult::Supports
                        && !receipt.executed_at_revision.is_empty()
                } else {
                    receipt.executed_at_revision == bundle.revision
                },
            "inconsistent execution receipt"
        );
        let hash = record
            .artifact
            .strip_suffix(".log")
            .context("invalid log filename")?;
        ensure!(
            hash.len() == 64 && hash.bytes().all(|c| c.is_ascii_hexdigit()),
            "invalid log digest"
        );
        let path = out.join(&record.artifact);
        ensure!(path.symlink_metadata()?.is_file(), "expected a regular log");
        let bytes = fs::read(&path)?;
        ensure!(
            digest(&bytes) == hash,
            "log digest mismatch: {}",
            record.artifact
        );
        let log: Log = serde_json::from_slice(&bytes)?;
        let result = task.runner.classify(&task.verifier, &log)?;
        ensure!(
            &task.record(record.artifact.clone(), result, &log) == record,
            "observation does not match log"
        );
        logs.push(log);
    }
    Ok(Run {
        capture: Capture::read(out, &bundle.revision),
        inventory: initial.clone(),
        plan,
        bundle,
        context: frozen,
        receipts,
        logs,
    })
}

/// Show local observations, never a claim about the current checkout.
#[derive(Serialize)]
struct Entry {
    run: String,
    revision: Option<String>,
    checks: usize,
    reused: usize,
    shared: usize,
    supported: usize,
    error: Option<String>,
}

pub(super) fn list(
    parent: &Path,
    output: &crate::OutputArgs,
    stdout: &mut impl Write,
) -> Result<std::process::ExitCode> {
    let mut entries = Vec::new();
    for child in fs::read_dir(parent)? {
        let child = child?;
        if !child.file_type()?.is_dir() {
            continue;
        }
        let path = child.path();
        let directory = if path.join("plan.json").exists() {
            path
        } else if path
            .join("evidence")
            .symlink_metadata()
            .is_ok_and(|m| m.is_dir())
        {
            path.join("evidence")
        } else {
            continue;
        };
        let mut entry = Entry {
            run: directory.display().to_string(),
            revision: None,
            checks: 0,
            reused: 0,
            shared: 0,
            supported: 0,
            error: None,
        };
        match open(&directory) {
            Ok(run) => {
                entry.revision = Some(run.bundle.revision);
                entry.checks = run.bundle.records.len();
                entry.shared = run
                    .receipts
                    .iter()
                    .filter(|r| r.shared_with.is_some())
                    .count();
                entry.reused = run
                    .receipts
                    .iter()
                    .filter(|r| r.reason == Reason::Reusable)
                    .count();
                entry.supported = run
                    .bundle
                    .records
                    .iter()
                    .filter(|r| r.result == EvidenceResult::Supports)
                    .count();
            }
            Err(error) => entry.error = Some(error.to_string()),
        }
        entries.push(entry);
    }
    entries.sort_by(|a, b| a.run.cmp(&b.run));
    if output.json {
        crate::write_json(stdout, &entries, output.pretty)?;
    } else {
        for item in &entries {
            if let Some(error) = &item.error {
                writeln!(stdout, "- {} · invalid · {error}", item.run)?;
            } else {
                writeln!(
                    stdout,
                    "- {} · {} · {}/{} supporting checks · {} reused · {} shared",
                    item.run,
                    item.revision.as_deref().unwrap_or_default(),
                    item.supported,
                    item.checks,
                    item.reused,
                    item.shared
                )?;
            }
        }
    }
    Ok(crate::exit_from_bool(
        entries.iter().all(|e| e.error.is_none()),
    ))
}
