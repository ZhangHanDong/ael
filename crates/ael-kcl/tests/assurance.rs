#![cfg(unix)]

use std::process::Command;
use std::thread;
use std::time::{Duration, Instant};

use ael_kcl::{KclError, load_workspace_with_timeout};
use ael_testkit::TestRepo;
use rustix::fs::{Mode, OFlags, open};
use rustix::io::Errno;

#[test]
fn eight_active_compilers_block_a_ninth_until_release() {
    // Hold eight real public API calls inside manifest reads. A nonblocking writer
    // succeeds only after the corresponding worker has actually entered its read.
    let repos: Vec<_> = (0..8).map(|_| TestRepo::non_git()).collect();
    let probe = TestRepo::non_git();
    probe
        .with_kcl_mod("probe", &[])
        .spec("main.k", "value = 1\n");
    let budget = Duration::from_secs(20);
    thread::scope(|scope| {
        let mut writers = Vec::new();
        let mut calls = Vec::new();
        for repo in &repos {
            repo.spec("main.k", "value = 1\n");
            let manifest = repo.path(".ael/kcl.mod");
            assert!(
                Command::new("mkfifo")
                    .arg(&manifest)
                    .status()
                    .unwrap()
                    .success()
            );
            calls.push(scope.spawn(|| load_workspace_with_timeout(repo.root(), budget)));
            let start = Instant::now();
            loop {
                match open(
                    &manifest,
                    OFlags::WRONLY | OFlags::NONBLOCK | OFlags::CLOEXEC,
                    Mode::empty(),
                ) {
                    Ok(writer) => {
                        writers.push(writer);
                        break;
                    }
                    Err(Errno::NXIO) if start.elapsed() < budget / 2 => thread::yield_now(),
                    other => panic!("worker did not reach its manifest: {other:?}"),
                }
            }
        }
        // A missing directory fails at discovery immediately on an admitted worker.
        // A valid but slow KCL input could time out even with an ineffective cap.
        let missing = probe.path("absent");
        let wait = Duration::from_millis(500);
        let started = Instant::now();
        let error = load_workspace_with_timeout(&missing, wait).unwrap_err();
        assert!(started.elapsed() >= wait.saturating_sub(Duration::from_millis(10)));
        assert!(matches!(
            error.downcast_ref::<KclError>(),
            Some(KclError::CompileTimeout { timeout }) if *timeout == wait
        ));
        assert!(calls.iter().all(|call| !call.is_finished()));
        drop(writers);
        for call in calls {
            call.join().unwrap().unwrap();
        }
        let admitted = load_workspace_with_timeout(&missing, budget).unwrap_err();
        assert_eq!(
            admitted.downcast_ref::<std::io::Error>().unwrap().kind(),
            std::io::ErrorKind::NotFound
        );
        load_workspace_with_timeout(probe.root(), budget).unwrap();
    });
}
