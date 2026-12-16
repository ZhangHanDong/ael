import type { AssuranceReport } from '../ael/schema';
import { type Example, readInspection } from '../review/inspection';
import { checkTask } from './task';
import type { Copy } from './words';

export const examples = {
  ael: {
    ws: 'self',
    commit: '6ea6679',
    run: '718ce63962c3c032ce104d5408a6cead0fa3659ef992801ed7341d67bf5807ae',
  },
  tokio: {
    ws: 'tokio',
    commit: '553cc3b',
    run: '0d06851702cdf092645fdac477b9b6303fc87f884dc58c340a20f0e29d25a9ce',
  },
  'tokio-before': {
    ws: 'tokio',
    commit: '553cc3b',
    run: 'b6634caa1e863d9986fe9eb09c79bd4ffe6005815d6bf441252242401a5b86a7',
  },
} as const;

export function exampleTask(key: Example, report: AssuranceReport, { phrase: t }: Copy) {
  const request =
    key === 'ael'
      ? t(
          '哪些检查可以阻止一份证据不足的交付？',
          'Can the checks stop a delivery with insufficient evidence?',
        )
      : t(
          '取消文件写入，会不会留下不该写入的数据？',
          'Can cancelling a write leave unexpected data in the file?',
        );
  const changes =
    key === 'ael'
      ? t(
          '为关键要求增加来源追溯，加入独立签名检查和报告复核。',
          'Trace critical requirements, check independent signatures and review imported results.',
        )
      : key === 'tokio'
        ? t(
            '保留原有检查，增加两项取消测试。Tokio 实现未改动。',
            'Kept both original tests and added two cancellation tests. Tokio code was unchanged.',
          )
        : t(
            '只运行已有的延迟错误和写入顺序测试。',
            'Ran only the original error and write-order tests.',
          );
  return checkTask(
    {
      request,
      changes,
      revision: report.revision,
      claims:
        key === 'ael'
          ? [
              'invariant.scoped_evidence_gate',
              'operation.ael_cli::collect_and_replay_evidence',
              'operation.workbench_ui::inspect_assurance_snapshot',
            ]
          : ['operation.fs::file_write'],
    },
    report,
  );
}

export async function loadExample(
  ws: string,
  current: AssuranceReport,
  key: Example,
  signal: AbortSignal,
) {
  if (examples[key].ws !== ws) throw new Error('Different workspace');
  const response = await fetch(`${import.meta.env.BASE_URL}docs/runs/${key}.json`, { signal });
  if (!response.ok) throw new Error('Archive unavailable');
  const { report, errors } = readInspection(await response.json(), current);
  if (errors || report.revision !== examples[key].run) throw new Error('Different archived run');
  return report;
}

// Human wording for these exact archived declarations only. A local report is
// always rendered from its own text, even when a claim ID happens to match.
type Wording = { question: [string, string]; result: [string, string] };
const cases = new Map<string, Map<string, Wording>>([
  [
    'operation.fs::file_write',
    new Map([
      [
        'cancel_pending_write',
        {
          question: [
            '等待中的单次写入被取消后，文件里会多出数据吗？',
            'Does a cancelled pending write add any bytes?',
          ],
          result: [
            '取消后只有 OLD。重试一次后为 OLDNEW，新增内容只出现一次。',
            'Only OLD remained after cancellation. One retry produced OLDNEW exactly once.',
          ],
        },
      ],
      [
        'accepted_prefix',
        {
          question: [
            '取消分段写入后，已接收的那部分还在吗？',
            'Does an accepted prefix remain after cancellation?',
          ],
          result: [
            '写入 16 KiB 加 1 字节时取消，先前接收的 16 KiB 仍在文件中。',
            'Cancelling a 16 KiB plus one byte write preserved the accepted 16 KiB prefix.',
          ],
        },
      ],
      [
        'deferred_error',
        {
          question: [
            '上一次写入失败，下次写入能发现吗？',
            'Does the next write report an earlier error?',
          ],
          result: [
            '上一次排队的写入失败后，下一次写入返回了错误。',
            'The next write returned an error after the queued write failed.',
          ],
        },
      ],
      [
        'write_order',
        {
          question: [
            '连续提交的内容会按顺序写入吗？',
            'Do consecutive writes preserve their order?',
          ],
          result: [
            '第二次写入等到第一次完成，写入顺序与提交顺序一致。',
            'The second write waited for the first. Both arrived in order.',
          ],
        },
      ],
    ]),
  ],
  [
    'invariant.scoped_evidence_gate',
    new Map([
      [
        'admission',
        {
          question: [
            '少一项关键检查能否阻止交付？',
            'Does one missing critical check block delivery?',
          ],
          result: [
            '即使其他场景全部通过，少一项关键检查仍会阻止交付。',
            'A missing critical check blocked delivery even when all other cases passed.',
          ],
        },
      ],
      [
        'contradictions',
        {
          question: [
            '出现反例或矛盾时，系统能阻止通过吗？',
            'Do conflicting results or counterexamples block a pass?',
          ],
          result: [
            '相互矛盾的结果和反例都阻止了通过。过期记录不能抵消反例。',
            'Contradictions and counterexamples blocked a pass. Old results did not override a counterexample.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.ael_cli::collect_and_replay_evidence',
    new Map([
      [
        'authenticity',
        {
          question: [
            '签名是否对应这次运行和正确的角色？',
            'Are signatures tied to the run and the correct role?',
          ],
          result: [
            '交换角色、改动签收记录或使用未授权的签名，都会被拒绝。',
            'Swapped roles, altered receipts and unauthorized signatures were rejected.',
          ],
        },
      ],
      [
        'independent_delivery',
        {
          question: [
            '缺少独立签名时能否阻止发布？',
            'Does a missing independent signature block release?',
          ],
          result: [
            '去掉一个签名会阻止发布。只验证部分要求时，签名齐全也无法通过。',
            'Removing one signature blocked delivery. Even two valid signatures could not approve a partial selection.',
          ],
        },
      ],
      [
        'intent_audit',
        {
          question: [
            '能发现遗漏或被弱化的要求吗？',
            'Can the audit detect missing or weakened requirements?',
          ],
          result: [
            '省略要求或改动验证目标后，审计发现了差异。',
            'The audit caught omitted requirements and changes to the expected behavior.',
          ],
        },
      ],
      [
        'provenance',
        {
          question: [
            '能识别日志或执行来源被篡改吗？',
            'Can replay detect altered logs or origins?',
          ],
          result: [
            '改动执行输入或保存的日志后，复核发现了差异。',
            'Replay detected changes to execution inputs and saved logs.',
          ],
        },
      ],
      [
        'runner',
        {
          question: [
            '跳过的测试或同名测试会被误算为通过吗？',
            'Can skipped or namesake tests count as a pass?',
          ],
          result: [
            '跳过、被过滤、失败或来自其他目标的同名测试都没有被计为通过。',
            'Skipped, filtered, failed and namesake tests in other targets did not count as passes.',
          ],
        },
      ],
      [
        'selective_revalidation',
        {
          question: [
            '依赖改动后，相关检查会失效吗？',
            'Do dependency changes invalidate affected checks?',
          ],
          result: [
            '依赖改变后，受影响的检查重新执行，未受影响的结果保留了原始来源。',
            'Affected checks ran again after a dependency changed. Unaffected results retained their origins.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.workbench_ui::inspect_assurance_snapshot',
    new Map([
      [
        'snapshot',
        {
          question: [
            '工作台会拒绝与计划不符的报告吗？',
            'Does the Workbench reject a substituted report?',
          ],
          result: [
            '统计不符、替换要求、结论缺少依据或记录关联错误的报告均被拒绝。',
            'Reports with incorrect totals, substituted requirements, unsupported verdicts or broken links were rejected.',
          ],
        },
      ],
    ]),
  ],
]);

export function exampleCase(key: Example | undefined, claim: string, id: string, { phrase }: Copy) {
  if (!key || (key === 'ael') === (claim === 'operation.fs::file_write')) return;
  const item = cases.get(claim)?.get(id);
  if (item) return { question: phrase(...item.question), result: phrase(...item.result) };
}
