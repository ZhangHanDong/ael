// Standalone, one-shot host linked against the pinned relax-compiler library.
// All calls into the unit are serialized here. Only the guest starts a thread.
use relax_compiler::{
    domain,
    jit::{self, FnKey, Unit},
    load_with_std, owner,
    program::DefId,
    reload::{self, Edit, Rung},
    tcx::Tcx,
    Session,
};
use std::sync::Arc;
use std::time::{Duration, Instant};

fn main() {
    let contaminate = std::env::args().nth(1).as_deref() == Some("--contaminate");
    let path = std::fs::canonicalize("ael-checks/guest.rs").unwrap();
    let source = std::fs::read_to_string(&path).unwrap();
    let path = path.to_str().unwrap().to_owned();
    let sess = Arc::new(Session::default());
    let (prog, core, app) = load_with_std(&sess, &path, "isolation", false).unwrap();
    let def = |name: &str| {
        prog.defs
            .iter()
            .enumerate()
            .find_map(|(i, d)| {
                let id = DefId(i as u32);
                (d.krate == app && prog.name(id) == name).then_some(id)
            })
            .unwrap()
    };
    let defs = ["write", "read", "tick", "start", "samples", "stop"].map(def);
    let file = prog.def(defs[2]).file;
    let mut tcx = Tcx::new();
    tcx.collect(&prog);
    let unit = Unit::new(prog, tcx, core);
    let [write, read, tick, start, samples, stop] = defs.map(|d| {
        owner::call(owner::Class::Program, || {
            let id = unit.fn_id(FnKey::Inst(d, vec![]));
            unit.entry(id)
        })
    });
    let a = domain::create(&unit);
    let b = domain::create(&unit);
    assert!(a != 0 && b != 0 && a != b);
    // Transfer ownership until the worker has joined. If an assertion fails while
    // the guest is running, the isolated process exits with the unit still live.
    let up = Box::into_raw(unit);
    let caller = domain::current();
    let call = |base, entry, mut out: u64| {
        // SAFETY: both blocks and the unit outlive this synchronous call. Each
        // entry is fn(&mut u64) and none retains the argument after returning.
        let result =
            unsafe { jit::call_jit_in(up, base, entry, std::ptr::addr_of_mut!(out) as u64) };
        assert_eq!(domain::current(), caller);
        result.map(|_| out).map_err(|p| p.message)
    };
    let run = |base, entry, value| call(base, entry, value).unwrap();
    let advance = || {
        // Two increments cover a read already in flight when polling begins.
        let goal = run(b, samples, 0) + 2;
        let deadline = Instant::now() + Duration::from_secs(10);
        while run(b, samples, 0) < goal {
            assert!(Instant::now() < deadline, "B stopped sampling");
            std::thread::sleep(Duration::from_millis(1));
        }
    };
    let observe = |stage: &str| {
        let live = domain::blocks();
        assert!(live.contains(&a) && live.contains(&b));
        advance();
        assert_eq!(run(a, samples, 0), 0);
        println!(
            "{stage} {} {} {}",
            run(a, read, 0),
            run(b, read, 0),
            run(b, samples, 0)
        );
    };
    let edit = |file, body: &str, rung| {
        let src = source.replace("let delta = 1;", body);
        assert_ne!(src, source);
        let edit = Edit {
            file,
            path: path.clone(),
            src: src.into_bytes(),
        };
        assert_eq!(domain::enter(a), caller);
        // SAFETY: this is the sole host submitting edits. The same live unit
        // owns the file and both blocks. B only samples atomics in unchanged code.
        let outcome = unsafe { reload::apply_update(up, vec![edit]) };
        assert_eq!(domain::enter(caller), a);
        assert_eq!(outcome.rung, rung, "{:?}", outcome.lines);
        assert!(outcome.failure.is_none() && !outcome.pending);
        if rung == Rung::Patch {
            assert_eq!(outcome.names, ["isolation::tick"]);
            assert_eq!(outcome.files.len(), 1);
            assert_ne!(outcome.group, 0);
        }
        outcome
    };

    assert_eq!((run(a, read, 0), run(b, read, 0)), (5, 5));
    run(a, write, 11);
    run(b, write, 73);
    run(b, start, 73);
    observe("seed");
    run(a, tick, 0);
    observe("original");
    let good = edit(file, "let delta = 10;", Rung::Patch);
    run(a, tick, 0);
    observe("patch");
    if contaminate {
        // Both foreground observations will still see 73. Only the worker can
        // catch this transient, deliberately misdirected write.
        run(b, write, 99);
        advance();
        run(b, write, 73);
    }
    let file = good.files[0];
    let refusal = edit(file, "let delta: u64 = false;", Rung::Refuse);
    assert!(refusal.lines.iter().any(|line| line.contains("E0308")));
    assert!(refusal.names.is_empty() && refusal.undo.is_none());
    run(a, tick, 0);
    observe("refuse");
    let mut fault = edit(file, "let delta: u64 = [1, 2][*out as usize];", Rung::Patch);
    assert_ne!(fault.group, good.group);
    let panic = call(a, tick, 11).unwrap_err();
    assert!(panic.contains("index out of bounds"), "{panic}");
    observe("fault");
    let undo = fault.undo.take().unwrap();
    assert_eq!(undo.group, fault.group);
    assert_eq!(domain::enter(a), caller);
    // SAFETY: A's failing call has returned. Revert only the latest installed
    // group on its originating unit. The worker never enters the changed body.
    let restored = unsafe { reload::rollback(up, undo, "isolation probe") };
    assert_eq!(domain::enter(caller), a);
    assert_eq!(restored.ok().unwrap(), ["isolation::tick"]);
    run(a, tick, 0);
    observe("rollback");
    edit(file, "let delta = 100;", Rung::Patch);
    run(a, tick, 0);
    observe("retry");
    let mismatches = run(b, stop, 0);
    // Code is shared. B must now use +100 on its own value, without changing A.
    run(b, tick, 0);
    println!(
        "reverse {} {} {mismatches}",
        run(a, read, 0),
        run(b, read, 0)
    );

    domain::destroy(b);
    domain::destroy(a);
    // SAFETY: the sole worker has joined, all guest calls have returned, and
    // this reclaims exactly the Box transferred above, once.
    unsafe { drop(Box::from_raw(up)) }
}
