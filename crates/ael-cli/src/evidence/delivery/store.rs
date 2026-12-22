//! Only the CLI creates this cache. The reader opens a fixed pointer and an
//! immutable, digest-named projection, never a directory named by a client.
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Component, Path, PathBuf};

use ael_model::assurance::delivery::DeliveryAttempt;
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use super::{Projection, digest};

const CACHE: &str = ".cache/assurance";
const POINTER: &str = ".cache/assurance/latest.json";
const LOCK: &str = ".cache/assurance/.latest.lock";
const MAX_PROJECTION: u64 = 16 * 1024 * 1024;

/// Paths in a stored input manifest are untrusted too.
fn relative(path: &Path) -> Result<()> {
    ensure!(
        !path.as_os_str().is_empty()
            && path
                .components()
                .all(|part| matches!(part, Component::Normal(_))),
        "invalid delivery path"
    );
    Ok(())
}

#[cfg(unix)]
fn regular(root: &Path, path: &Path) -> io::Result<File> {
    use rustix::fs::{Mode, OFlags, openat};
    let mut parent = File::open(root)?;
    let mut parts = path.components().peekable();
    while let Some(part) = parts.next() {
        let mut flags = OFlags::RDONLY | OFlags::CLOEXEC | OFlags::NOFOLLOW | OFlags::NONBLOCK;
        if parts.peek().is_some() {
            flags |= OFlags::DIRECTORY;
        }
        parent = openat(&parent, part.as_os_str(), flags, Mode::empty())?.into();
    }
    Ok(parent)
}

#[cfg(not(unix))]
fn regular(root: &Path, path: &Path) -> io::Result<File> {
    let mut current = root.to_owned();
    for part in path.components() {
        current.push(part);
        let meta = current.symlink_metadata()?;
        if !meta.is_dir() && !meta.is_file() {
            return Err(io::ErrorKind::InvalidInput.into());
        }
    }
    if !current.canonicalize()?.starts_with(root) {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    File::open(current)
}

/// A missing build input may have appeared since collection. Check each
/// component with the same no-link rules as the recorded inputs.
pub(super) fn present(root: &Path, path: &Path) -> Result<bool> {
    relative(path)?;
    match regular(root, path) {
        Ok(_) => Ok(true),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e.into()),
    }
}

pub(super) fn bytes(root: &Path, path: &Path, limit: u64) -> Result<Vec<u8>> {
    relative(path)?;
    let file = regular(root, path)?;
    let meta = file.metadata()?;
    ensure!(
        meta.is_file() && meta.len() <= limit,
        "invalid delivery file"
    );
    let mut data = Vec::new();
    file.take(limit + 1).read_to_end(&mut data)?;
    ensure!(data.len() as u64 <= limit, "delivery file too large");
    Ok(data)
}

fn ensure_directory(path: &Path) -> Result<()> {
    if let Err(e) = fs::create_dir(path)
        && e.kind() != io::ErrorKind::AlreadyExists
    {
        return Err(e.into());
    }
    ensure!(
        path.symlink_metadata()?.is_dir() && path.canonicalize()? == path,
        "expected a local directory: {}",
        path.display()
    );
    Ok(())
}

// The user may have entered the worktree through an alias (e.g. /tmp on
// macOS). Resolve the root prefix only. Preserve every component below it
// so the normal no-link rules still apply to the cache and to input files.
pub(super) fn worktree_relative(root: &Path, path: &Path) -> Result<Option<PathBuf>> {
    let full = std::path::absolute(path)?;
    if let Ok(relative) = full.strip_prefix(root) {
        return Ok(Some(relative.to_owned()));
    }
    for prefix in full.ancestors().skip(1) {
        if prefix.canonicalize().is_ok_and(|real| real == root) {
            return Ok(Some(full.strip_prefix(prefix)?.to_owned()));
        }
    }
    Ok(None)
}

/// Direct child runs and the existing RUN/evidence convention are managed.
/// Arbitrary --out locations must leave even the pointer untouched.
pub(super) fn managed(root: &Path, directory: &Path) -> Result<bool> {
    let Some(full) = worktree_relative(root, directory)? else {
        return Ok(false);
    };
    let cache = root.join(CACHE);
    let Ok(path) = full.strip_prefix(CACHE) else {
        return Ok(false);
    };
    relative(path)?;
    let nested = path.components().count() == 2 && path.ends_with("evidence");
    if !nested && path.components().count() != 1 {
        return Ok(false);
    }
    ensure_directory(&root.join(".cache"))?;
    ensure_directory(&cache)?;
    if nested {
        ensure_directory(&root.join(full.parent().context("missing run parent")?))?;
    }
    Ok(true)
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Pointer {
    version: u32,
    worktree: String,
    pub generation: u64,
    pub attempt: DeliveryAttempt,
    snapshot: Option<String>,
}

impl Pointer {
    pub(super) fn load(root: &Path) -> Result<Self> {
        let worktree = digest(root.as_os_str().as_encoded_bytes());
        let data = match bytes(root, Path::new(POINTER), 2048) {
            Ok(data) => data,
            Err(e)
                if e.downcast_ref::<io::Error>()
                    .is_some_and(|e| e.kind() == io::ErrorKind::NotFound) =>
            {
                return Ok(Self {
                    version: 1,
                    worktree,
                    generation: 0,
                    attempt: DeliveryAttempt::None,
                    snapshot: None,
                });
            }
            Err(e) => return Err(e),
        };
        let pointer: Self = serde_json::from_slice(&data)?;
        ensure!(
            pointer.version == 1
                && pointer.worktree == worktree
                && pointer.generation > 0
                && matches!(
                    pointer.attempt,
                    DeliveryAttempt::Collecting
                        | DeliveryAttempt::Failed
                        | DeliveryAttempt::Completed
                ),
            "invalid delivery pointer"
        );
        Ok(pointer)
    }

    pub(super) fn read(&self, root: &Path) -> Result<Option<Projection>> {
        let Some(id) = &self.snapshot else {
            ensure!(
                self.attempt != DeliveryAttempt::Completed,
                "missing completed snapshot"
            );
            return Ok(None);
        };
        ensure!(
            id.len() == 64 && id.bytes().all(|b| b.is_ascii_hexdigit()),
            "invalid snapshot digest"
        );
        let data = bytes(root, &snapshot_path(id), MAX_PROJECTION)?;
        ensure!(&digest(&data) == id, "invalid snapshot contents");
        let snapshot: Projection = serde_json::from_slice(&data)?;
        let last = &snapshot.delivery;
        ensure!(
            last.generation > 0
                && last.generation <= self.generation
                && (self.attempt == DeliveryAttempt::Completed)
                    == (last.generation == self.generation)
                && last.origin.independent_approval.is_none()
                && last.origin.revision == last.report.revision
                && last.origin.coverage == last.report.coverage
                && last.origin.passed == last.report.passed
                && last.comparison.as_ref().is_none_or(|d| d.to == last.origin
                    && d.from.independent_approval.is_none()
                    && d.version == 1),
            "inconsistent delivery snapshot"
        );
        Ok(Some(snapshot))
    }

    pub(super) fn publish(&mut self, root: &Path, projection: &Projection) -> Result<()> {
        let data = serde_json::to_vec(projection)?;
        ensure!(
            data.len() as u64 <= MAX_PROJECTION,
            "delivery projection too large"
        );
        let id = digest(&data);
        let target = root.join(snapshot_path(&id));
        let mut tmp = NamedTempFile::new_in(root.join(CACHE))?;
        tmp.write_all(&data)?;
        tmp.as_file().sync_all()?;
        tmp.persist_noclobber(target)?;
        self.snapshot = Some(id);
        self.attempt = DeliveryAttempt::Completed;
        Ok(())
    }
}

fn snapshot_path(id: &str) -> PathBuf {
    Path::new(CACHE).join(format!("delivery-{id}.json"))
}

/// Lock only the short pointer update. The caller never holds a lock while
/// running project code. A late writer cannot roll back a newer generation.
pub(super) fn update<T>(root: &Path, edit: impl FnOnce(&mut Pointer) -> Result<T>) -> Result<T> {
    let lock = match File::create_new(root.join(LOCK)) {
        Ok(file) => file,
        Err(e) if e.kind() == io::ErrorKind::AlreadyExists => regular(root, Path::new(LOCK))?,
        Err(e) => return Err(e.into()),
    };
    ensure!(lock.metadata()?.is_file(), "invalid delivery lock");
    lock.lock()?;
    let mut pointer = Pointer::load(root)?;
    let result = edit(&mut pointer)?;
    let mut tmp = NamedTempFile::new_in(root.join(CACHE))?;
    serde_json::to_writer(&mut tmp, &pointer)?;
    tmp.as_file().sync_all()?;
    tmp.persist(root.join(POINTER))?;
    Ok(result)
}
