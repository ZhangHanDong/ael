import digests from '../ael/archive-digests.json';
import { type AssuranceReport, CheckReport } from '../ael/schema';
import { type Example, readInspection } from '../review/inspection';
import { checkTask } from './task';
import type { Copy } from './words';

export const examples = {
  ael: {
    ws: 'self',
    commit: 'cedf818',
    run: '4c4f6e684908a1c2828c5a11e683278596245c962aa00016c87fb49a77d2024a',
  },
  tokio: {
    ws: 'tokio',
    commit: '553cc3b',
    run: '4da499d316fd4698dbaaea3be0b5655059e8d5d541ad6305faee274cb5188956',
  },
  'tokio-before': {
    ws: 'tokio',
    commit: '553cc3b',
    run: '13af5f664a858d5b40c2d5980a1203a7d73bf19190d2949325be80c454696f1e',
  },
  relax: {
    ws: 'relax',
    commit: '0445481',
    run: '4871fd3ac20cdf5062bc35a24bc693b474d6d12b50bbd73cee8a8b9f9b4dd30a',
  },
  'relax-before': {
    ws: 'relax',
    commit: '0445481',
    run: 'ddab531445097b1f80187a6b3ef87525ceea566db2b6fbc776b0d861a5381a97',
  },
  'relax-lab': {
    ws: 'relax-lab',
    commit: '0445481',
    run: '7fdecf875a56b1bc2c17d6c0badd0a12ca9e565f022b3b3fb53f8bd315508cda',
  },
  'relax-lab-before': {
    ws: 'relax-lab',
    commit: '0445481',
    run: 'a50d6ec6863b76e610e014713bdad77527518c232a84043365a5138fe165c1c8',
  },
} as const;

const projectNames = {
  self: 'AEL',
  tokio: 'Tokio',
  relax: 'Relax',
  'relax-lab': 'Relax Lab',
};

export function exampleName(key: Example) {
  return projectNames[examples[key].ws];
}

const taskClaims = {
  self: [
    'invariant.scoped_evidence_gate',
    'operation.ael_cli::collect_and_replay_evidence',
    'operation.reader::inspect_assurance_snapshot',
  ],
  tokio: ['operation.fs::file_write'],
  relax: [
    'operation.compiler::live_update',
    'operation.compiler::reuse_check',
    'operation.compiler::read_verdict',
    'operation.backend::c_abi',
  ],
  'relax-lab': [
    'invariant.domain_statics',
    'operation.types::check_types',
    'operation.types::check_borrows',
    'operation.codegen::execute',
  ],
} satisfies Record<(typeof examples)[Example]['ws'], string[]>;

export function comparisons(ws: string, { phrase: t }: Copy): [Example, string][] {
  if (ws === 'tokio')
    return [
      ['tokio-before', t('原有测试', 'Original tests')],
      ['tokio', t('加入取消测试', 'With cancellation tests')],
    ];
  if (ws === 'relax')
    return [
      ['relax-before', t('基础检查', 'Basic checks')],
      ['relax', t('扩展检查', 'Extended checks')],
    ];
  if (ws === 'relax-lab')
    return [
      ['relax-lab-before', t('仅编译器对照', 'Compiler only')],
      ['relax-lab', t('加入双域观察', 'With two live domains')],
    ];
  return [];
}

export function exampleTask(key: Example, report: AssuranceReport, { phrase: t }: Copy) {
  const claims = taskClaims[examples[key].ws];
  if (key === 'relax-lab' || key === 'relax-lab-before') {
    return checkTask(
      {
        request: t(
          '热更新会改写另一个运行域的数据吗？选定的编译结果与 rustc 一致吗？',
          'Can a live edit change data in another domain? Do the selected compiler results agree with rustc?',
        ),
        changes:
          key === 'relax-lab'
            ? t(
                '复用三项编译器对照，增加双域观察和一次故意写错域的对照实验。',
                'Reused the three compiler checks. Observed both domains and tested the observer with a deliberate write to the wrong domain.',
              )
            : t(
                '检查类型、借用和生成代码的结果，尚未观察另一个运行域。',
                'Compared type checks, borrow checks and generated code. The second domain was not observed.',
              ),
        revision: report.revision,
        claims,
      },
      report,
    );
  }
  if (key === 'relax' || key === 'relax-before') {
    return checkTask(
      {
        request: t(
          '热重载后跑的是哪一版？缓存与原生调用的结果还可信吗？',
          'Which version ran after a live edit? Do cached checks and native calls still agree?',
        ),
        changes:
          key === 'relax'
            ? t(
                '复用两项基础检查，补查拒绝、回滚、挂起调用、测试结果归属、缓存失效和 C ABI。',
                'Reused both basic checks and checked refusals, rollback, suspended calls, verdicts, invalidation and the host C ABI.',
              )
            : t(
                '只检查多文件修改和依赖函数体变化后的缓存复用。',
                'Checked a multi-file edit and reuse after a dependency body changed.',
              ),
        revision: report.revision,
        claims,
      },
      report,
    );
  }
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
      claims,
    },
    report,
  );
}

export async function loadExample(ws: string, key: Example, signal: AbortSignal) {
  if (examples[key].ws !== ws) throw new Error('Different workspace');
  const response = await fetch(`${import.meta.env.BASE_URL}docs/runs/${key}.json`, { signal });
  if (!response.ok) throw new Error('Archive unavailable');
  // A curated archive belongs to its recorded plan. Pin all bytes (including the
  // declarations) before reading them. User-supplied files never take this path.
  const bytes = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== digests[key]) throw new Error('Different archived content');
  const input = CheckReport.parse(JSON.parse(new TextDecoder().decode(bytes)));
  if (input.status !== 'evaluated' || !input.assurance) throw new Error('Missing archive');
  const { report, errors } = readInspection(input, input.assurance);
  if (errors || report.revision !== examples[key].run) throw new Error('Different archived run');
  return report;
}

export function exampleTitle(example: Example | undefined, claim: string, { phrase: t }: Copy) {
  if (!example) return;
  const ws = examples[example].ws;
  const projectOnly =
    ws === 'relax' && ['invariant.domain_statics', 'requirement.edit_and_check'].includes(claim);
  if (!projectOnly && !taskClaims[ws].includes(claim)) return;
  switch (claim) {
    case 'operation.compiler::live_update':
      return t('热重载与回滚', 'Live edits and rollback');
    case 'operation.compiler::read_verdict':
      return t('区分本轮和历史测试结果', 'Fresh and inherited verdicts');
    case 'operation.compiler::reuse_check':
      return t('增量检查与缓存失效', 'Reuse and invalidation');
    case 'operation.backend::c_abi':
      return t('本机 C ABI 对照', 'Host C ABI comparison');
    case 'invariant.domain_statics':
      return t('运行域间的静态数据隔离', 'Static isolation across domains');
    case 'operation.types::check_types':
      return t('类型检查与错误定位', 'Type checks and error locations');
    case 'operation.types::check_borrows':
      return t('借用与所有权检查', 'Borrow and ownership checks');
    case 'operation.codegen::execute':
      return t('生成代码的运行结果', 'Generated code at runtime');
    case 'requirement.edit_and_check':
      return t('确定修改后实际运行的版本', 'Identify the version under test');
    case 'operation.fs::file_write':
      return t('文件写入与取消', 'File writes and cancellation');
    case 'invariant.scoped_evidence_gate':
      return t('关键检查缺失或出现反例时阻止交付', 'Stop delivery on gaps and counterexamples');
    case 'operation.ael_cli::collect_and_replay_evidence':
      return t('核对执行记录与独立签名', 'Check run records and independent signatures');
    case 'operation.reader::inspect_assurance_snapshot':
      return t('识别被改动的验证报告', 'Detect a substituted report');
  }
}

// Match the original wording as well as the archive. Never translate an
// unfamiliar limitation, even if a later report reuses the same claim ID.
export function exampleLimit(key: Example | undefined, text: string, { phrase }: Copy) {
  if (!key || !['relax', 'relax-lab'].includes(examples[key].ws)) return text;
  switch (text) {
    case 'One sampled atomic counter and one schedule cannot exclude shorter writes between reads, other static layouts or other schedules.':
      return phrase(
        '只采样了一个原子计数器。两次读取之间的短暂改写、其他静态数据布局和线程交错仍需单独验证。',
        text,
      );
    case 'Primary columns and diagnostic wording are outside this check. A Copy bound can point at the call or the argument.':
      return phrase(
        '本项只核对到行。Copy 约束报错时，Relax 指向调用，rustc 指向参数，列号不同。',
        text,
      );
    case 'These pairs do not exercise unsafe code, complex lifetime inference or suspension across await.':
      return phrase('这些样例没有覆盖 unsafe 代码、复杂生命周期推断或跨 await 的借用。', text);
    case 'Integer observations on this host do not cover floating point, other targets or all optimizations.':
      return phrase(
        '在 macOS ARM64 上对照了整数运算。浮点数、其他目标平台和更多优化组合仍需另测。',
        text,
      );
    case 'This example does not observe a second domain while the first reloads. A cross-domain write could go unnoticed.':
      return phrase(
        '热重载时只观察了一个运行域。如果它改写了另一个域的静态数据，这些检查发现不了。',
        text,
      );
    case 'An agreement on one host cannot establish behavior on other OS and CPU combinations.':
      return phrase('只在 macOS ARM64 上做了对照，其他操作系统和处理器组合还需单独验证。', text);
    default:
      return text;
  }
}

// Human wording for these exact archived declarations only. A local report is
// always rendered from its own text, even when a claim ID happens to match.
type Wording = { question: [string, string]; result: [string, string] };
const cases = new Map<string, Map<string, Wording>>([
  [
    'invariant.domain_statics',
    new Map([
      [
        'isolation',
        {
          question: [
            'A 热更新时，B 的计数还能保持 73 吗？',
            'Does B keep its counter at 73 while A reloads?',
          ],
          result: [
            'A 从 11 变到 142，B 的采样值始终为 73。故意把 B 短暂改成 99 再恢复，后台线程捕获了这次改写。',
            'A went from 11 to 142. Every sample of B was 73. In the control the worker caught a brief change to 99 before B returned to 73.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.types::check_types',
    new Map([
      [
        'types',
        {
          question: [
            '只改一行让类型出错，两个编译器都能发现吗？',
            'Do both compilers catch each one-line type error?',
          ],
          result: [
            '5 对样例的接受或拒绝结果、错误码和主行号均符合预期。E0277 在同一行标出了不同的列。',
            'All five pairs matched the expected verdict, error code and primary line. E0277 pointed to different columns on the same line.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.types::check_borrows',
    new Map([
      [
        'borrows',
        {
          question: [
            '借用冲突和移动后再使用会被拒绝吗？',
            'Do both compilers reject conflicting loans and use after move?',
          ],
          result: [
            '5 个有效程序都通过了。5 个错误版本都在预期行被拒绝，错误码与 rustc 一致。',
            'Both compilers accepted all five valid programs and rejected all five variants with the expected error codes and lines.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.codegen::execute',
    new Map([
      [
        'output',
        {
          question: [
            '边界值经过移位和回绕运算后，结果还一致吗？',
            'Do shifts and wrapping arithmetic agree at the boundaries?',
          ],
          result: [
            'Relax JIT、rustc 原生程序与独立的 BigInt 计算逐行一致，共 263 行。',
            'The Relax JIT, a native rustc build and a separate BigInt computation agreed on all 263 rows in order.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.compiler::live_update',
    new Map([
      [
        'publish',
        {
          question: ['同一次保存能更新两个文件吗？', 'Do both changed files take effect together?'],
          result: [
            '第二次修改得到 77 deep-v2 root-v2，与重新启动的结果一致。',
            'The second edit printed 77 deep-v2 root-v2, matching a fresh run.',
          ],
        },
      ],
      [
        'reject',
        {
          question: [
            '错误修改被拒绝后，程序还能继续更新吗？',
            'Can a valid edit follow a refusal?',
          ],
          result: [
            '两次错误修改均被拒绝。修正闭包后得到 Ok(304)。',
            'Both bad edits were refused. Correcting the closure produced Ok(304).',
          ],
        },
      ],
      [
        'recover',
        {
          question: [
            '补丁引发 panic 后，程序能恢复吗？',
            'Does the program recover from a panicking patch?',
          ],
          result: [
            '回滚后恢复到 4 4。下一次修改只改变第二个值，得到 4 10。',
            'Rollback restored 4 4. The next edit changed only the second value to yield 4 10.',
          ],
        },
      ],
      [
        'resume',
        {
          question: [
            '挂起的调用和新调用会看到什么？',
            'What do suspended and fresh calls observe?',
          ],
          result: [
            '异步状态布局改变后，挂起任务恢复得到 72，新调用得到 43。',
            'After the async layout change, the suspended future resumed with 72 and a new call returned 43.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.compiler::read_verdict',
    new Map([
      [
        'freshness',
        {
          question: [
            '显示通过的三项中，有几项是本轮跑的？',
            'Which of the three passes ran for this edit?',
          ],
          result: [
            '两项本轮通过，一项沿用上轮结果。故障与回滚使用相同批次，事件序号不同。',
            'Two fresh passes and one inherited pass. Fault and rollback shared a group with different event sequence numbers.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.compiler::reuse_check',
    new Map([
      [
        'body',
        {
          question: [
            '只改函数体时，未受影响的调用方能复用检查结果吗？',
            'Can an unaffected caller reuse a check after a body edit?',
          ],
          result: [
            '调用方复用了结果，诊断和退出码与全量检查一致。',
            'The caller reused its verdict. Diagnostics and exit status agreed with a full check.',
          ],
        },
      ],
      [
        'invalidate',
        {
          question: [
            '影响结果的输入变化后，会重新检查吗？',
            'Do changed inputs trigger new checks?',
          ],
          result: [
            '逐项改变公共签名、宏、Feature 和环境值，四项均按预期重查。',
            'A public signature, a macro, a feature and an environment value each triggered the expected checks.',
          ],
        },
      ],
    ]),
  ],
  [
    'operation.backend::c_abi',
    new Map([
      [
        'compare',
        {
          question: [
            '调用 C 函数的结果和 rustc 一致吗？',
            'Do C calls agree with rustc on this host?',
          ],
          result: [
            'macOS ARM64 上五个测试的十三行输出逐项一致。',
            'All thirteen output lines from five tests matched on macOS ARM64.',
          ],
        },
      ],
    ]),
  ],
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
    'operation.reader::inspect_assurance_snapshot',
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
  if (!key) return;
  const ws = examples[key].ws;
  if (ws === 'relax' && claim === 'invariant.domain_statics' && id === 'isolation') {
    return {
      question: phrase(
        '热重载一个运行域时，另一个域的静态数据能保持不变吗？',
        'When one domain reloads, do the other domain’s statics keep their values?',
      ),
      result: '',
    };
  }
  if (!taskClaims[ws].includes(claim)) return;
  const item = cases.get(claim)?.get(id);
  if (item) return { question: phrase(...item.question), result: phrase(...item.result) };
}
