import test from 'node:test';
import { compareChecks } from './common.mjs';

test('compare five valid and invalid type pairs', (t) => {
  compareChecks(t, [
    ['scalar', 'E0308', 'let x: u32 = 7;', 'let x: u32 = false;', '$', 'let _ = x;'],
    ['arity', 'E0061', 'let _ = one(1);', 'let _ = one(1, 2);', 'fn one(a: u32) -> u32 { a }', '$'],
    ['bound', 'E0277', 'only(1_u32);', 'only(String::new());', 'fn only<T: Copy>(_: T) {}', '$'],
    [
      'branches',
      'E0308',
      'let x = if true { 4 } else { 5 };',
      'let x = if true { 4 } else { false };',
      '$',
      'let _ = x;',
    ],
    ['length', 'E0308', 'take([1, 2, 3]);', 'take([1, 2]);', 'fn take(_: [u8; 3]) {}', '$'],
  ]);
});
