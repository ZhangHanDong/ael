// Both compilers run the same guest. The host supplies the loop bound at runtime.
enum Choice {
    Left(u32),
    Right(u32),
}

fn emit(x: u32) {
    let y = x.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    let choice = if x & 1 == 0 {
        Choice::Left(y)
    } else {
        Choice::Right(y)
    };
    let bits = match choice {
        Choice::Left(n) => n.rotate_left(x & 31),
        Choice::Right(n) => n.rotate_right(x & 31),
    };
    let table = [x, y, bits, !x];
    let index = (x % 4) as usize;
    let mut sum = 0u32;
    for v in &table[..=index] {
        sum = sum.wrapping_add(*v);
    }
    let signed = (x as i32) >> (x & 31);
    println!("{x} {y} {bits} {sum} {signed}");
}

fn main() {
    let end = std::env::args().nth(1).unwrap().parse::<u32>().unwrap();
    for x in 0..end {
        emit(x);
    }
    for x in [
        256,
        65535,
        65536,
        0x7fff_ffff,
        0x8000_0000,
        0xffff_fffe,
        u32::MAX,
    ] {
        emit(x);
    }
}
