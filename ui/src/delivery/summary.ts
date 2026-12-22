import type { AssuranceReport, ClaimAssessment } from '../ael/schema';
import type { Example, TaskNote } from '../review/inspection';
import { type assess, visibleClaims } from './assessment';
import { exampleCase, exampleLimit, exampleName, examples, exampleTitle } from './examples';
import type { Copy } from './words';

export type Assessment = ReturnType<typeof assess>;

export function outstanding(report: AssuranceReport, review: Assessment, { phrase: t }: Copy) {
  const { quality: q } = review;
  const c = report.coverage;
  const issues = [
    [review.errors, t('结构错误', 'Structural errors')],
    [c.conflicting_scopes, t('检查结果矛盾的场景', 'Cases with conflicting results')],
    [c.refuted_scopes, t('发现反例的场景', 'Cases with counterexamples')],
    [c.critical_gaps, t('关键缺口', 'Critical gaps')],
    [
      report.claims.reduce((n, item) => n + (item.declared_gaps?.length ?? 0), 0),
      t('已知未覆盖项', 'Declared limits'),
    ],
    [c.undeclared_claims, t('未定义验证场景的要求', 'Requirements without cases')],
    [c.stale_records, t('已过期的记录', 'Outdated records')],
    [q.challenged, t('有争议前提的要求', 'Requirements with disputed assumptions')],
    [q.mutationGaps, t('尚未证实能发现指定错误的检查', 'Checks with unresolved fault detection')],
    [q.reviewGaps, t('缺少独立复核的检查', 'Checks missing an independent review')],
    [q.missing, t('缺少有效记录的检查', 'Checks missing current records')],
  ] as const;
  return issues.filter(([n]) => n > 0);
}

export function summaryText(
  report: AssuranceReport,
  review: Assessment,
  task: TaskNote | undefined,
  example: Example | undefined,
  words: Copy,
  local = false,
) {
  const { phrase: t, state, verdict, action } = words;
  const limit = (text: string) => exampleLimit(example, text, words);
  const title = (c: ClaimAssessment) => exampleTitle(example, c.claim, words) ?? c.statement;
  const lines = [
    t('交付报告', 'Delivery report'),
    example
      ? `${t('历史示例', 'Archived example')} · ${exampleName(example)} · ${examples[example].commit}`
      : local
        ? t('最近一次本机采集 · 工具链待复核', 'Last local run · toolchain not rechecked')
        : t('导入的报告', 'Imported report'),
    `${t('运行指纹', 'Run fingerprint')} · ${report.revision}`,
    '',
    `${t('整个项目', 'Whole project')} · ${verdict[review.outcome]}`,
    t('已验证场景', 'Cases verified') +
      ' · ' +
      review.project.supported +
      ' / ' +
      review.project.scopes,
    ...outstanding(report, review, words).map(([count, label]) => `${label} · ${count}`),
    t('独立发布审批未经认证', 'Independent release approval not authenticated'),
    action[review.outcome],
  ];
  if (task && review.task) {
    lines.push(
      '',
      t('任务说明（由提供者填写）', 'Task note (supplied context)'),
      `${t('原始要求', 'Request')} · ${task.request}`,
      `${t('做了什么', 'What changed')} · ${task.changes}`,
      t('任务内已验证场景', 'Task cases verified') +
        ' · ' +
        review.task.supported +
        ' / ' +
        review.task.scopes,
      ...review.taskClaims.flatMap((c) => [
        '',
        `${state[c.status]} · ${title(c)}${example ? ` [${c.claim}]` : ''}`,
        ...(c.declared_gaps ?? []).map(
          (gap) => `  ${t('尚未覆盖', 'Not covered')} · ${limit(gap)}`,
        ),
        ...c.obligations.map((o) => {
          const entry = exampleCase(example, c.claim, o.id, words);
          const result = entry && o.status === 'verified_within_scope' ? ` ${entry.result}` : '';
          return `  ${state[o.status]} · ${entry?.question ?? o.property}${result}`;
        }),
      ]),
    );
  }
  const gaps = visibleClaims(report, undefined, 'attention', '', (c) => c.statement);
  if (gaps.length)
    lines.push(
      '',
      gaps.length > 5
        ? t(
            '全项目优先处理的前五项（完整列表见原报告）',
            'First five open requirements by priority (see the report for all)',
          )
        : t('全项目待处理', 'Open across the project'),
      ...gaps
        .slice(0, 5)
        .map((c) =>
          c.status === 'verified_within_scope' && c.declared_gaps?.length
            ? `${t('尚未覆盖', 'Not covered')} · ${c.declared_gaps.map(limit).join(' ')}`
            : `${state[c.status]} · ${title(c)}`,
        ),
    );
  return `${lines.join('\n')}\n`;
}

export function download(file: Blob, name: string) {
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
