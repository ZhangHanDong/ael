import test from 'node:test';
import { cacheTests } from './common.mjs';

test('reuse the unaffected caller after a body edit', () => {
  cacheTests(['a_dependency_body_edit_checks_only_that_dependency']);
});
