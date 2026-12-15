//! Bounded runners. Each requires a tool-specific observation in addition to exit status.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::process::Command;

use ael_model::assurance::MutationResult;
use anyhow::{Result, ensure};
use serde_json::{Value, json};

use super::adapter::{Log, Runner, identifier, symbol, target_option};
use super::plan::local_input;

pub(super) const TEMP: &str = "{ael-temporary-directory}";

fn test_runner(package: &str, target: &str, test: &str, features: &[String]) -> Runner {
    Runner::CargoTest {
        kind: None,
        package: package.into(),
        target: target.into(),
        test: test.into(),
        features: features.to_vec(),
    }
}

pub(super) fn validate(runner: &Runner, root: &Path, verifier: &str) -> Result<()> {
    match runner {
        Runner::Loom {
            package,
            target,
            test,
            features,
            branches,
            ..
        } => {
            ensure!(*branches > 0, "Loom needs a nonzero branch bound");
            test_runner(package, target, test, features).validate(root, verifier)?;
        }
        Runner::Kani {
            manifest,
            harness,
            unwind,
        } => {
            let (file, name) = symbol(verifier)?;
            let manifest = local_input(root, manifest)?;
            ensure!(
                manifest.ends_with("Cargo.toml")
                    && local_input(root, file)?.starts_with(manifest.parent().unwrap_or(root))
                    && harness.split("::").all(identifier)
                    && (harness == name || harness.ends_with(&format!("::{name}")))
                    && *unwind > 0,
                "expected an exact Kani proof harness and positive unwind bound"
            );
        }
        Runner::CargoFuzz {
            target,
            seed,
            runs,
            max_len,
        } => {
            ensure!(
                identifier(target) && *seed > 0 && *runs >= 2 && *max_len > 0,
                "expected a fixed fuzz seed, at least two runs and positive length"
            );
            let file = format!("fuzz/fuzz_targets/{target}.rs");
            local_input(root, &file)?;
            ensure!(
                verifier == format!("file:{file}"),
                "bind the selected fuzz target source"
            );
        }
        Runner::CargoMutants {
            package,
            target,
            test,
            file,
            mutations,
        } => {
            test_runner(package, target, test, &[]).validate(root, verifier)?;
            local_input(root, file)?;
            let (path, _) = symbol(verifier)?;
            let target = target.strip_prefix("test:").unwrap_or_default();
            ensure!(
                !target.is_empty()
                    && path.ends_with(&format!("tests/{target}.rs"))
                    && !file.starts_with('-')
                    && !file.contains(['?', '[', ']', '*', '{', '}', ':']),
                "select one integration test target and a literal source file"
            );
            let mut names = std::collections::BTreeSet::new();
            ensure!(
                !mutations.is_empty()
                    && mutations.iter().all(|(id, name)| {
                        !id.trim().is_empty()
                            && name.starts_with(&format!("{file}:"))
                            && !name.chars().any(char::is_control)
                            && names.insert(name)
                    }),
                "expected distinct exact cargo-mutants names from the selected file"
            );
        }
        _ => unreachable!(),
    }
    Ok(())
}

fn literal(text: &str) -> String {
    let mut result = String::new();
    for c in text.chars() {
        if r"\.+*?()|[]{}^$".contains(c) {
            result.push('\\');
        }
        result.push(c);
    }
    result
}

pub(super) fn argv(runner: &Runner) -> Result<Vec<String>> {
    Ok(match runner {
        Runner::Loom {
            package,
            target,
            test,
            features,
            ..
        } => test_runner(package, target, test, features).argv()?,
        Runner::Kani {
            manifest,
            harness,
            unwind,
        } => vec![
            "cargo".into(),
            "kani".into(),
            "--manifest-path".into(),
            manifest.clone(),
            "--harness".into(),
            harness.clone(),
            "--exact".into(),
            "--unwind".into(),
            unwind.to_string(),
            "--output-format".into(),
            "terse".into(),
            "--target-dir".into(),
            TEMP.into(),
        ],
        Runner::CargoFuzz {
            target,
            seed,
            runs,
            max_len,
        } => vec![
            "cargo".into(),
            "+nightly".into(),
            "fuzz".into(),
            "run".into(),
            target.clone(),
            TEMP.into(),
            "--".into(),
            format!("-runs={runs}"),
            format!("-max_len={max_len}"),
            format!("-seed={seed}"),
        ],
        Runner::CargoMutants {
            package,
            target,
            test,
            file,
            mutations,
        } => {
            let names = mutations
                .values()
                .map(|s| literal(s))
                .collect::<Vec<_>>()
                .join("|");
            let mut cmd = [
                "cargo",
                "mutants",
                "--no-config",
                "--baseline",
                "run",
                "--jobs",
                "1",
                "--colors",
                "never",
                "--no-times",
                "--package",
                package,
                "--file",
                file,
                "--re",
                &format!("^({names})$"),
                "--test-tool",
                "cargo",
                "--output",
                TEMP,
                "--",
                "--locked",
            ]
            .map(String::from)
            .to_vec();
            cmd.extend(target_option(target)?);
            cmd.extend(
                [
                    "--", "--exact", "--format", "pretty", "--color", "never", test,
                ]
                .map(String::from),
            );
            cmd
        }
        _ => unreachable!(),
    })
}

pub(super) fn configure(runner: &Runner, command: &mut Command, dir: &Path) {
    if let Runner::Loom {
        preemptions,
        branches,
        ..
    } = runner
    {
        if let Ok(flags) = std::env::var("CARGO_ENCODED_RUSTFLAGS") {
            let separator = if flags.is_empty() { "" } else { "\x1f" };
            command.env(
                "CARGO_ENCODED_RUSTFLAGS",
                format!("{flags}{separator}--cfg\x1floom"),
            );
        } else {
            let flags = std::env::var("RUSTFLAGS").unwrap_or_default();
            command.env("RUSTFLAGS", format!("{flags} --cfg loom"));
        }
        command
            .env_remove("LOOM_MAX_PERMUTATIONS")
            .env_remove("LOOM_MAX_DURATION")
            .env("LOOM_MAX_PREEMPTIONS", preemptions.to_string())
            .env("LOOM_MAX_BRANCHES", branches.to_string())
            .env("LOOM_CHECKPOINT_INTERVAL", "1")
            .env("LOOM_CHECKPOINT_FILE", dir.join("path.json"));
    }
}

fn kani_metadata(dir: &Path, harness: &str, matches: &mut Vec<Value>) -> Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let kind = entry.file_type()?;
        if kind.is_dir() {
            kani_metadata(&entry.path(), harness, matches)?;
        } else if kind.is_file()
            && entry
                .file_name()
                .to_string_lossy()
                .ends_with(".kani-metadata.json")
        {
            let metadata: Value = super::history::load(&entry.path())?;
            for proof in metadata["proof_harnesses"].as_array().into_iter().flatten() {
                if proof["pretty_name"] == harness {
                    matches.push(
                        json!({"harness":proof["pretty_name"],"source":proof["original_file"],
                        "line":proof["original_start_line"],"attributes":proof["attributes"]}),
                    );
                }
            }
        }
    }
    Ok(())
}

fn mutation_output(dir: &Path) -> Result<Option<Value>> {
    let out = dir.join("mutants.out");
    if !out.symlink_metadata().is_ok_and(|d| d.is_dir()) {
        return Ok(None);
    }
    let Ok(mut results) = super::history::load::<Value>(&out.join("outcomes.json")) else {
        return Ok(None);
    };
    // Preserve the exact libtest observations: a reported catch is useful only if
    // the selected test passed before mutation and failed when the fault was applied.
    for outcome in results["outcomes"].as_array_mut().into_iter().flatten() {
        let Some(name) = outcome["log_path"].as_str() else {
            return Ok(None);
        };
        let path = local_input(&out, name)?;
        let text = fs::read_to_string(path)?;
        let lines: Vec<_> = text.lines().filter(|s| s.starts_with("test ")).collect();
        outcome["libtest"] = json!(lines);
    }
    Ok(Some(results))
}

pub(super) fn capture(runner: &Runner, root: &Path, dir: &Path) -> Result<Option<Value>> {
    Ok(match runner {
        Runner::Loom { .. } => super::history::load(&dir.join("path.json")).ok(),
        Runner::Kani { harness, .. } => {
            let mut matches = Vec::new();
            kani_metadata(dir, harness, &mut matches)?;
            if matches.len() == 1 {
                matches.pop()
            } else {
                None
            }
        }
        Runner::CargoFuzz { target, .. } => {
            let info = Command::new("cargo")
                .current_dir(root)
                .args([
                    "+nightly",
                    "metadata",
                    "--format-version",
                    "1",
                    "--manifest-path",
                    "fuzz/Cargo.toml",
                    "--no-deps",
                    "--locked",
                ])
                .output()?;
            if !info.status.success() {
                return Ok(None);
            }
            let value: Value = serde_json::from_slice(&info.stdout)?;
            let sources: Vec<_> = value["packages"]
                .as_array()
                .into_iter()
                .flatten()
                .flat_map(|package| package["targets"].as_array().into_iter().flatten())
                .filter(|bin| bin["kind"][0] == "bin" && bin["name"] == *target)
                .filter_map(|bin| Path::new(bin["src_path"].as_str()?).strip_prefix(root).ok())
                .collect();
            Some(json!({"targets":sources}))
        }
        Runner::CargoMutants { .. } => mutation_output(dir)?,
        _ => None,
    })
}

pub(super) fn loom_checked(runner: &Runner, log: &Log) -> bool {
    let Runner::Loom { preemptions, .. } = runner else {
        return true;
    };
    log.detail.as_ref().is_some_and(|d| {
        d["preemption_bound"] == *preemptions
            && d["branches"]["entries"]
                .as_array()
                .is_some_and(|v| !v.is_empty())
    })
}

fn test_summary(outcome: &Value, test: &str, passed: bool) -> bool {
    let end = if passed { "ok" } else { "FAILED" };
    let marker = format!("test {test} ... {end}");
    let result = if passed {
        "test result: ok. 1 passed; 0 failed; 0 ignored;"
    } else {
        "test result: FAILED. 0 passed; 1 failed; 0 ignored;"
    };
    let Some(lines) = outcome["libtest"].as_array() else {
        return false;
    };
    lines.iter().filter(|s| **s == marker).count() == 1
        && lines
            .iter()
            .any(|s| s.as_str().is_some_and(|s| s.starts_with(result)))
}

pub(super) fn mutations(runner: &Runner, log: &Log) -> BTreeMap<String, MutationResult> {
    use MutationResult::{Inconclusive, Killed, Survived};
    let Runner::CargoMutants {
        mutations,
        test,
        file,
        package,
        ..
    } = runner
    else {
        return BTreeMap::new();
    };
    let mut results = mutations
        .keys()
        .map(|id| (id.clone(), Inconclusive))
        .collect::<BTreeMap<_, _>>();
    let Some(detail) = &log.detail else {
        return results;
    };
    let Some(rows) = detail["outcomes"].as_array() else {
        return results;
    };
    if rows.len() != mutations.len() + 1
        || detail["total_mutants"] != mutations.len()
        || !rows.iter().any(|r| {
            r["scenario"] == "Baseline" && r["summary"] == "Success" && test_summary(r, test, true)
        })
    {
        return results;
    }
    for (id, name) in mutations {
        let mut hits = rows.iter().filter(|row| {
            let m = &row["scenario"]["Mutant"];
            m["name"] == *name && m["file"] == *file && m["package"] == *package
        });
        if let Some(row) = hits.next()
            && hits.next().is_none()
        {
            let verdict = match row["summary"].as_str() {
                Some("CaughtMutant") if test_summary(row, test, false) => Killed,
                Some("MissedMutant") if test_summary(row, test, true) => Survived,
                _ => Inconclusive,
            };
            results.insert(id.clone(), verdict);
        }
    }
    results
}

pub(super) fn supported(runner: &Runner, verifier: &str, log: &Log) -> Result<bool> {
    let Some(detail) = &log.detail else {
        return Ok(false);
    };
    let text = format!("{}\n{}", log.stdout, log.stderr);
    Ok(match runner {
        Runner::Kani {
            manifest, harness, ..
        } => {
            let (file, _) = symbol(verifier)?;
            let base = Path::new(manifest).parent().unwrap_or(Path::new(""));
            detail["harness"] == *harness
                && detail["attributes"]["kind"] == "Proof"
                && detail["attributes"]["should_panic"] == false
                && detail["source"]
                    .as_str()
                    .is_some_and(|s| base.join(s) == Path::new(file))
                && text
                    .lines()
                    .any(|s| s.trim() == format!("Checking harness {harness}..."))
                && text
                    .lines()
                    .any(|s| s.trim() == "VERIFICATION:- SUCCESSFUL")
                && text.lines().any(|s| {
                    s.trim()
                        .strip_prefix("** 0 of ")
                        .and_then(|n| n.strip_suffix(" failed"))
                        .is_some_and(|n| n.parse::<usize>().is_ok_and(|n| n > 0))
                })
                && text.lines().any(|s| {
                    s.trim() == "Complete - 1 successfully verified harnesses, 0 failures, 1 total."
                })
        }
        Runner::CargoFuzz {
            target, runs, seed, ..
        } => {
            detail["targets"] == json!([format!("fuzz/fuzz_targets/{target}.rs")])
                && text
                    .lines()
                    .any(|s| s.trim() == format!("INFO: Seed: {seed}"))
                && text
                    .lines()
                    .any(|s| s.starts_with(&format!("#{runs}\tDONE ")))
                && text
                    .lines()
                    .any(|s| s.starts_with(&format!("Done {runs} runs in ")))
        }
        Runner::CargoMutants { .. } => {
            let results = mutations(runner, log);
            !results.is_empty() && results.values().all(|m| *m == MutationResult::Killed)
        }
        _ => unreachable!(),
    })
}
