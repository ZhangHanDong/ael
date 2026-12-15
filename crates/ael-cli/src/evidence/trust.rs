//! Detached OpenSSH signatures bind a producer or an independent reviewer to one
//! complete run. AEL never locates private keys, invokes an agent or signs for a user.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use anyhow::{Context, Result, ensure};
use clap::ValueEnum;
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use super::history::{self, Run};
use super::intent::Register;

#[derive(Debug, Clone, Copy, Serialize, ValueEnum)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Role {
    Producer,
    Reviewer,
}

impl Role {
    fn signature(self) -> &'static str {
        match self {
            Self::Producer => "producer.sig",
            Self::Reviewer => "reviewer.sig",
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Signer {
    id: String,
    public_key: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    version: u32,
    producer: Signer,
    reviewer: Option<Signer>,
}

pub(super) fn statement(run: &Run, role: Role, intents: Option<&Register>) -> Result<Vec<u8>> {
    let mut value = serde_json::json!({
        "version": 1, "role": role,
        "assertion": match role {
            Role::Producer => "I attest to these observations and their recorded execution origins.",
            Role::Reviewer => "I reviewed how the attached verifiers and observations address their declared properties and scopes.",
        },
        "inventory": run.inventory,
        "plan": run.plan, "context": run.context,
        "receipts": run.receipts, "evidence": run.bundle,
    });
    if let Some(register) = intents {
        value["version"] = 2.into();
        value["intents"] = serde_json::to_value(register)?;
        value["assertion"] = match role {
            Role::Producer => "I attest to these observations, their execution origins and the attached intent register used for this run.",
            Role::Reviewer => "I reviewed the original commitments, assumptions and forbidden outcomes against the attached checks and observations.",
        }.into();
    }
    let mut bytes = serde_json::to_vec_pretty(&value)?;
    bytes.push(b'\n');
    Ok(bytes)
}

impl Signer {
    fn key(&self) -> Result<&str> {
        ensure!(
            !self.id.is_empty()
                && self
                    .id
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'.' | b'-' | b'@')),
            "expected a single literal SSH principal"
        );
        let mut parts = self.public_key.split_whitespace();
        let (kind, key) = (parts.next(), parts.next().unwrap_or_default());
        // A raw Ed25519 SSH key is 51 bytes. Accept only its unpadded encoding.
        ensure!(
            kind == Some("ssh-ed25519")
                && key.len() == 68
                && key
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'+' || c == b'/'),
            "expected an Ed25519 public key"
        );
        Ok(key)
    }

    fn verify(
        &self,
        directory: &Path,
        run: &Run,
        role: Role,
        intents: Option<&Register>,
    ) -> Result<()> {
        let mut allowed = NamedTempFile::new()?;
        writeln!(allowed, "{} ssh-ed25519 {}", self.id, self.key()?)?;
        let path = directory.join(role.signature());
        let context = || {
            format!(
                "cannot read detached {role:?} signature at {}",
                path.display()
            )
        };
        ensure!(
            path.symlink_metadata().with_context(context)?.is_file(),
            "expected a regular {role:?} signature file at {}",
            path.display()
        );
        let mut signature = NamedTempFile::new()?;
        signature.write_all(&fs::read(&path).with_context(context)?)?;
        let message = statement(run, role, intents)?;
        let namespace = if intents.is_some() {
            "ael-assurance-v2"
        } else {
            "ael-assurance-v1"
        };
        let mut child = Command::new("ssh-keygen")
            .args(["-Y", "verify", "-f"])
            .arg(allowed.path())
            .args(["-I", &self.id, "-n", namespace, "-s"])
            .arg(signature.path())
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .context("starting OpenSSH signature verification")?;
        let written = child
            .stdin
            .take()
            .context("opening signature input")?
            .write_all(&message);
        let status = child.wait()?;
        ensure!(
            status.success() && written.is_ok(),
            "untrusted {role:?} signature"
        );
        Ok(())
    }
}

/// The release gate and authenticated cache reads always require two external
/// principals. Historical verification can still use a single producer.
pub(super) struct Authority {
    pub policy: PathBuf,
    pub signatures: Option<PathBuf>,
    pub independent: bool,
    pub intents: Option<Register>,
}

impl Authority {
    pub(super) fn authenticate(&self, root: &Path, directory: &Path, run: &mut Run) -> Result<()> {
        let path = self
            .policy
            .canonicalize()
            .with_context(|| format!("cannot locate trust policy at {}", self.policy.display()))?;
        ensure!(
            !path.starts_with(directory.canonicalize()?),
            "supply a trust policy independently of the evidence directory"
        );
        ensure!(
            !self.independent || !path.starts_with(root),
            "an independent gate needs an operator policy outside the checkout"
        );
        let policy: Policy = history::load(&self.policy)
            .with_context(|| format!("cannot load trust policy at {}", self.policy.display()))?;
        ensure!(
            matches!(
                (policy.version, self.intents.is_some()),
                (1, false) | (2, true)
            ),
            "version 2 requires gate --intents and version 1 cannot authenticate an intent register"
        );
        ensure!(
            !self.independent || policy.reviewer.is_some(),
            "the independent gate requires a reviewer"
        );
        if let Some(peer) = &policy.reviewer {
            ensure!(
                peer.id != policy.producer.id && peer.key()? != policy.producer.key()?,
                "an independent review requires distinct identities and keys"
            );
        }
        let signatures = self.signatures.as_deref().unwrap_or(directory);
        ensure!(
            signatures
                .symlink_metadata()
                .with_context(|| format!(
                    "cannot locate signature directory at {}",
                    signatures.display()
                ))?
                .is_dir(),
            "expected a signature directory at {}",
            signatures.display()
        );
        policy
            .producer
            .verify(signatures, run, Role::Producer, self.intents.as_ref())?;
        if let Some(peer) = &policy.reviewer {
            peer.verify(signatures, run, Role::Reviewer, self.intents.as_ref())?;
        }
        // Authentication is a projection for this verification only. Never write a
        // reviewer supplied by the caller to the original observation ledger.
        for record in &mut run.bundle.records {
            record.producer = format!("ssh:{}", policy.producer.id);
            record.reviewer = policy.reviewer.as_ref().map(|r| format!("ssh:{}", r.id));
        }
        Ok(())
    }
}
