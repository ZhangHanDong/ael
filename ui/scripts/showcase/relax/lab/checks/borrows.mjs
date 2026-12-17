import test from 'node:test';
import { compareChecks } from './common.mjs';

test('compare five valid and invalid borrow pairs', (t) => {
  compareChecks(t, [
    ['moved', 'E0382', 'drop(y);', 'drop(x);', 'let x = String::new();', 'let y = x;', '$'],
    [
      'exclusive',
      'E0499',
      'let b = &mut y;',
      'let b = &mut x;',
      'let mut x = 1;',
      'let mut y = 2;',
      'let a = &mut x;',
      '$',
      '*a = *b;',
    ],
    [
      'assignment',
      'E0506',
      'let y = 2;',
      'x = 2;',
      'let mut x = 1;',
      'let a = &x;',
      '$',
      'let _ = *a + x;',
    ],
    [
      'shared',
      'E0502',
      'let b = &mut y;',
      'let b = &mut x;',
      'let mut x = 1;',
      'let mut y = 2;',
      'let a = &x;',
      '$',
      '*b = *a;',
    ],
    [
      'lifetime',
      'E0597',
      'a = &outer;',
      'a = &inner;',
      'let outer = 0;',
      'let a;',
      '{',
      'let inner = 1;',
      '$',
      '}',
      'let _ = *a;',
    ],
  ]);
});
