import type { AssuranceStatus, EvidenceGap } from '../ael/schema';
import type { Outcome } from './assessment';

export type Language = 'zh' | 'en';
export function language(): Language {
  if (typeof window !== 'undefined' && window.location.hash === '#zh') return 'zh';
  return typeof navigator !== 'undefined' && /^zh\b/i.test(navigator.language) ? 'zh' : 'en';
}

export function copy(lang: Language) {
  const phrase = (zh: string, en: string) => (lang === 'zh' ? zh : en);
  const verdict: Record<Outcome, string> = {
    plan: phrase('尚未载入验证结果', 'No results loaded'),
    structural: phrase('结构检查未通过', 'Structural checks failed'),
    empty: phrase('这份报告没有执行记录', 'No execution records in this report'),
    expired: phrase('所有记录均已过期', 'All records are out of date'),
    conflict: phrase('检查结果互相矛盾', 'Checks disagree'),
    refuted: phrase('发现了反例', 'A check found a counterexample'),
    incomplete: phrase('仍有要求未得到验证', 'Some requirements remain open'),
    rejected: phrase('本次运行未通过', 'This run did not pass'),
    complete: phrase('声明的场景全部通过', 'All declared cases passed'),
  };
  const action: Record<Outcome, string> = {
    structural: phrase(
      '先核对报告中的结构错误，修正后重新验证。',
      'Resolve the structural errors in the report and run the checks again.',
    ),
    plan: phrase(
      '需要一次运行的报告，才能判断这次交付。',
      'A run report is needed to assess this delivery.',
    ),
    empty: phrase(
      '补充与这些要求对应的执行记录。',
      'Collect results for the declared requirements.',
    ),
    expired: phrase(
      '按当前版本和配置重新运行检查。',
      'Run the checks again on the current version and configuration.',
    ),
    conflict: phrase(
      '先核对相互冲突的记录与运行条件。',
      'Compare the conflicting records and their run conditions.',
    ),
    refuted: phrase(
      '先复现反例，修复后再验证。',
      'Reproduce the failure and check the fix before delivery.',
    ),
    incomplete: phrase(
      '先补齐未验证的要求，再判断能否交付。',
      'Resolve the open requirements before deciding on delivery.',
    ),
    rejected: phrase('检查这次运行的日志和退出状态。', 'Review the run logs and exit status.'),
    complete: phrase(
      '仍需独立核对原始需求和发布签名。',
      'Review the original request and release signatures independently.',
    ),
  };
  const state: Record<AssuranceStatus, string> = {
    verified_within_scope: phrase('已验证', 'Verified'),
    unverified: phrase('尚未验证', 'Not yet verified'),
    partially_verified: phrase('部分验证', 'Partly verified'),
    inconclusive: phrase('结论不足', 'Inconclusive'),
    conflicting_evidence: phrase('结果矛盾', 'Conflicting results'),
    refuted: phrase('发现反例', 'Counterexample'),
  };
  const gap: Record<EvidenceGap, string> = {
    missing_evidence: phrase('缺少有效记录', 'No current result'),
    independent_review_required: phrase('缺少独立复核', 'Independent review missing'),
    mutation_not_killed: phrase('未证实能检出指定错误', 'Fault detection unconfirmed'),
    mutation_survived: phrase('测试漏掉了注入的错误', 'A test missed an injected fault'),
    challenged_assumption: phrase('前提存在争议', 'An assumption is disputed'),
  };
  return { phrase, verdict, action, state, gap };
}
export type Copy = ReturnType<typeof copy>;
