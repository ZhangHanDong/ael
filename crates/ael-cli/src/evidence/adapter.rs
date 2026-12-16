//! Explicit local runners. No command or shell fragment comes from a KCL file.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use ael_model::assurance::EvidenceResult;
use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::advanced;
use super::plan::local_input;

fn collector_executable() -> std::io::Result<PathBuf> {
    // A Cargo runner may relink target/debug/ael during collection. Linux then
    // appends " (deleted)" to current_exe(). The collector's proc link still
    // addresses the running binary for the lifetime of every child process.
    #[cfg(target_os = "linux")]
    {
        let running = PathBuf::from(format!("/proc/{}/exe", std::process::id()));
        if running.is_file() {
            return Ok(running);
        }
    }
    std::env::current_exe()
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum CargoKind {
    UnitTest,
    IntegrationTest,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "tool", rename_all = "snake_case", deny_unknown_fields)]
pub(super) enum Runner {
    CargoTest {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        kind: Option<CargoKind>,
        package: String,
        target: String,
        test: String,
        #[serde(default)]
        features: Vec<String>,
    },
    CargoClippy {
        package: String,
        manifest: String,
    },
    Loom {
        package: String,
        target: String,
        test: String,
        preemptions: u32,
        branches: u32,
        #[serde(default)]
        features: Vec<String>,
    },
    Kani {
        manifest: String,
        harness: String,
        unwind: u32,
    },
    CargoFuzz {
        target: String,
        seed: u32,
        runs: u32,
        max_len: u32,
    },
    CargoMutants {
        package: String,
        target: String,
        test: String,
        file: String,
        mutations: BTreeMap<String, String>,
    },
    NodeTest {
        file: String,
        test: String,
    },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Log {
    pub argv: Vec<String>,
    pub exit: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub detail: Option<Value>,
}

pub(super) fn identifier(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('-')
        && name
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
}

pub(super) fn target_option(target: &str) -> Result<Vec<String>> {
    if target == "lib" {
        return Ok(vec!["--lib".into()]);
    }
    if let Some((kind, name)) = target.split_once(':')
        && matches!(kind, "test" | "bin")
        && identifier(name)
    {
        return Ok(vec![format!("--{kind}"), name.to_owned()]);
    }
    anyhow::bail!("expected lib, bin:NAME or test:NAME as a Cargo target")
}

pub(super) fn symbol(verifier: &str) -> Result<(&str, &str)> {
    verifier
        .strip_prefix("symbol:")
        .and_then(|symbol| symbol.split_once('#'))
        .ok_or_else(|| anyhow::anyhow!("expected a file-qualified symbol verifier"))
}

// Retain the Cargo facts needed for replay without copying a registry listing and
// machine-specific paths into every transcript. Keep test output and diagnostics.
fn cargo_transcript(root: &Path, stdout: &str) -> String {
    let mut text = String::new();
    let mut harness = false;
    for line in stdout.lines() {
        if !harness && let Ok(event) = serde_json::from_str::<Value>(line) {
            match event["reason"].as_str() {
                Some("compiler-artifact") => {
                    let relative = |path: &Value| {
                        path.as_str().and_then(|s| {
                            Path::new(s).strip_prefix(root).ok().map(Path::to_path_buf)
                        })
                    };
                    let Some(manifest) = relative(&event["manifest_path"]) else {
                        continue;
                    };
                    let target = &event["target"];
                    text.push_str(&json!({
                        "reason": "compiler-artifact", "manifest": manifest,
                        "source": relative(&target["src_path"]), "name": target["name"],
                        "kind": target["kind"],
                        "test_binary": event["profile"]["test"] == true && event["executable"].is_string(),
                    }).to_string());
                    text.push('\n');
                    continue;
                }
                Some("build-finished") => harness = true,
                Some("build-script-executed") => continue,
                _ => {}
            }
        }
        text.push_str(line);
        text.push('\n');
    }
    text
}

fn cargo_build_succeeded(text: &str, matches: impl Fn(&Value) -> bool) -> bool {
    let mut built = false;
    for line in text.lines() {
        if let Ok(event) = serde_json::from_str::<Value>(line) {
            match event["reason"].as_str() {
                Some("compiler-artifact") => built |= matches(&event),
                Some("build-finished") => return built && event["success"] == true,
                _ => {}
            }
        }
    }
    false
}

// Only accept a direct target or a conventional Rust submodule belonging to it.
// A same-named test from a sibling target, crate or module is not the bound test.
fn test_artifact(event: &Value, target: &str, file: &str, test: &str) -> bool {
    let (kind, name) = target.split_once(':').unwrap_or((target, ""));
    if event["test_binary"] != true
        || event["kind"][0] != kind
        || (!name.is_empty() && event["name"] != name)
    {
        return false;
    }
    let Some(source) = event["source"].as_str().map(Path::new) else {
        return false;
    };
    let file = Path::new(file);
    if source == file {
        return true;
    }
    let Some(dir) = source.parent() else {
        return false;
    };
    let Ok(relative) = file.strip_prefix(dir) else {
        return false;
    };
    if !file.extension().is_some_and(|s| s == "rs") {
        return false;
    }
    let module = relative.with_extension("");
    let parts = module
        .iter()
        .filter_map(|part| part.to_str())
        .filter(|s| *s != "mod");
    let mut symbols = test.split("::");
    parts.into_iter().all(|name| symbols.next() == Some(name)) && symbols.next().is_some()
}

impl Runner {
    pub fn method(&self) -> &'static str {
        match self {
            Self::CargoTest {
                kind: Some(CargoKind::UnitTest),
                ..
            } => "unit_test",
            Self::CargoTest {
                kind: Some(CargoKind::IntegrationTest),
                ..
            } => "integration_test",
            Self::CargoTest { .. } => "cargo_test",
            Self::CargoClippy { .. } => "cargo_clippy",
            Self::NodeTest { .. } => "node_test",
            Self::Loom { .. } => "loom",
            Self::Kani { .. } => "kani",
            Self::CargoFuzz { .. } => "cargo_fuzz",
            Self::CargoMutants { .. } => "cargo_mutants",
        }
    }

    pub fn tools(&self) -> &'static [(&'static str, &'static [&'static str])] {
        match self {
            Self::NodeTest { .. } => &[("node", &["--version"])],
            Self::CargoTest { .. } | Self::Loom { .. } => {
                &[("cargo", &["-V"]), ("rustc", &["-vV"])]
            }
            Self::Kani { .. } => &[("cargo", &["-V"]), ("cargo", &["kani", "--version"])],
            Self::CargoFuzz { .. } => &[
                ("cargo", &["+nightly", "fuzz", "--version"]),
                ("rustc", &["+nightly", "-vV"]),
            ],
            Self::CargoMutants { .. } => &[
                ("cargo", &["-V"]),
                ("rustc", &["-vV"]),
                ("cargo", &["mutants", "--version"]),
            ],
            Self::CargoClippy { .. } => &[
                ("cargo", &["-V"]),
                ("rustc", &["-vV"]),
                ("cargo", &["clippy", "--version"]),
            ],
        }
    }

    pub fn validate(&self, root: &Path, verifier: &str) -> Result<()> {
        match self {
            Self::CargoTest {
                package,
                target,
                test,
                features,
                kind,
            } => {
                if let Some(kind) = kind {
                    ensure!(
                        matches!(kind, CargoKind::IntegrationTest) == target.starts_with("test:"),
                        "the requested test kind does not match the Cargo target"
                    );
                }
                ensure!(
                    identifier(package) && features.iter().all(|s| identifier(s)),
                    "invalid Cargo package or feature"
                );
                target_option(target)?;
                ensure!(
                    test.split("::").all(identifier),
                    "expected an exact libtest name"
                );
                let (file, name) = symbol(verifier)?;
                local_input(root, file)?;
                ensure!(
                    test == name || test.ends_with(&format!("::{name}")),
                    "test {test} does not name {verifier}"
                );
            }
            Self::CargoClippy { package, manifest } => {
                ensure!(
                    identifier(package)
                        && verifier == format!("file:{manifest}")
                        && local_input(root, manifest)?.ends_with("Cargo.toml"),
                    "bind Clippy to the selected package manifest"
                );
            }
            Self::NodeTest { file, test } => {
                local_input(root, file)?;
                ensure!(
                    verifier == format!("file:{file}")
                        && !test.is_empty()
                        && test.trim() == test
                        && !test.contains(['\n', '\r', '#']),
                    "invalid Node test or file binding"
                );
            }
            _ => advanced::validate(self, root, verifier)?,
        }
        Ok(())
    }

    pub fn argv(&self) -> Result<Vec<String>> {
        let args = match self {
            Self::CargoTest {
                package,
                target,
                test,
                features,
                ..
            } => {
                let mut args = vec![
                    "cargo".into(),
                    "test".into(),
                    "--message-format=json".into(),
                    "--locked".into(),
                    "--package".into(),
                    package.clone(),
                ];
                args.extend(target_option(target)?);
                if !features.is_empty() {
                    args.extend(["--features".into(), features.join(",")]);
                }
                args.extend(
                    [
                        "--", "--exact", "--format", "pretty", "--color", "never", test,
                    ]
                    .map(String::from),
                );
                args
            }
            Self::CargoClippy { package, .. } => [
                "cargo",
                "clippy",
                "--locked",
                "--package",
                package,
                "--all-targets",
                "--message-format=json",
                "--",
                "-D",
                "warnings",
            ]
            .map(String::from)
            .to_vec(),
            Self::NodeTest { file, .. } => vec![
                "node".into(),
                "--test".into(),
                "--test-reporter=tap".into(),
                "--".into(),
                format!("./{file}"),
            ],
            _ => advanced::argv(self)?,
        };
        Ok(args)
    }

    pub fn execute(&self, root: &Path) -> Result<Log> {
        let argv = self.argv()?;
        let scratch = tempfile::tempdir()?;
        // TMPDIR may be an alias (e.g. /tmp on macOS). Use the same canonical
        // root for the tool and for containment checks on its output logs.
        let scratch_path = scratch.path().canonicalize()?;
        let mut command = Command::new(&argv[0]);
        command
            .args(argv[1..].iter().map(|arg| {
                if arg == advanced::TEMP {
                    scratch_path.as_os_str()
                } else {
                    arg.as_ref()
                }
            }))
            .current_dir(root)
            .stdin(Stdio::null())
            .env_remove("AEL_BASE")
            .env("AEL_NO_DAEMON", "1")
            .env("CARGO_TERM_COLOR", "never")
            .env_remove("FORCE_COLOR")
            .env("AEL_BIN", collector_executable()?);
        advanced::configure(self, &mut command, &scratch_path);
        let result = command.output();
        Ok(match result {
            Ok(out) => Log {
                argv,
                detail: advanced::capture(self, root, &scratch_path)?,
                exit: out.status.code(),
                stdout: match self {
                    Self::CargoTest { .. } | Self::CargoClippy { .. } | Self::Loom { .. } => {
                        cargo_transcript(root, &String::from_utf8_lossy(&out.stdout))
                    }
                    _ => String::from_utf8_lossy(&out.stdout).into_owned(),
                },
                stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
            },
            Err(err) => Log {
                argv,
                exit: None,
                detail: None,
                stdout: String::new(),
                stderr: err.to_string(),
            },
        })
    }

    /// A skipped/filtered test, compilation error or crashed runner cannot establish a
    /// property. A test failure alone does not distinguish a broken harness from a refutation.
    pub fn classify(&self, verifier: &str, log: &Log) -> Result<EvidenceResult> {
        ensure!(
            log.argv == self.argv()?,
            "saved command does not match the runner"
        );
        if log.exit != Some(0) {
            return Ok(EvidenceResult::Inconclusive);
        }
        let ok = match self {
            Self::CargoTest { test, target, .. } | Self::Loom { test, target, .. } => {
                let (file, _) = symbol(verifier)?;
                let line = format!("test {test} ... ok");
                advanced::loom_checked(self, log)
                    && cargo_build_succeeded(&log.stdout, |event| {
                        test_artifact(event, target, file, test)
                    })
                    && log.stdout.lines().filter(|s| *s == line).count() == 1
                    && log
                        .stdout
                        .lines()
                        .any(|s| s.starts_with("test result: ok. 1 passed; 0 failed; 0 ignored;"))
            }
            Self::CargoClippy { manifest, .. } => {
                cargo_build_succeeded(&log.stdout, |event| event["manifest"] == *manifest)
            }
            Self::NodeTest { test, .. } => {
                log.stdout
                    .lines()
                    .filter(|line| {
                        line.strip_prefix("ok ")
                            .and_then(|s| s.split_once(" - "))
                            .is_some_and(|(number, name)| {
                                number.parse::<usize>().is_ok() && name == test
                            })
                    })
                    .count()
                    == 1
            }
            _ => advanced::supported(self, verifier, log)?,
        };
        Ok(if ok {
            EvidenceResult::Supports
        } else {
            EvidenceResult::Inconclusive
        })
    }
}
