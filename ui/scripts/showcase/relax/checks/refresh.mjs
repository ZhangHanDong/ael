import test from 'node:test';
import { cacheTests } from './common.mjs';

test('invalidate affected checks for four changed inputs', () => {
  cacheTests([
    'a_changed_pub_item_checks_the_crates_above',
    'a_macro_change_checks_the_crates_its_expansions_reach',
    'a_feature_flip_checks_again',
    'an_env_value_change_checks_again',
  ]);
});
