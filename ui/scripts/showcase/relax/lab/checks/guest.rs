// Compiled by Relax. The same functions run against two live static blocks.
use std::sync::atomic::{AtomicU64, Ordering::SeqCst};
use std::sync::Mutex;
use std::thread::{self, JoinHandle};
use std::time::Duration;

static STATE: AtomicU64 = AtomicU64::new(5);
static LIVE: AtomicU64 = AtomicU64::new(0);
static READS: AtomicU64 = AtomicU64::new(0);
static WORKER: Mutex<Option<JoinHandle<u64>>> = Mutex::new(None);

fn write(out: &mut u64) {
    STATE.store(*out, SeqCst);
}

fn read(out: &mut u64) {
    *out = STATE.load(SeqCst);
}

fn tick(out: &mut u64) {
    let delta = 1;
    *out = STATE.fetch_add(delta, SeqCst) + delta;
}

fn start(out: &mut u64) {
    let expected = *out;
    LIVE.store(1, SeqCst);
    *WORKER.lock().unwrap() = Some(thread::spawn(move || {
        let mut mismatches = 0u64;
        while LIVE.load(SeqCst) != 0 {
            if STATE.load(SeqCst) != expected {
                mismatches += 1;
            }
            READS.fetch_add(1, SeqCst);
            thread::sleep(Duration::from_micros(50));
        }
        mismatches
    }));
}

fn samples(out: &mut u64) {
    *out = READS.load(SeqCst);
}

fn stop(out: &mut u64) {
    LIVE.store(0, SeqCst);
    let worker = WORKER.lock().unwrap().take().unwrap();
    *out = worker.join().unwrap();
}
