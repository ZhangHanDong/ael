import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import type { CheckDisposition, CommitmentChange, EvidenceDiff, ReuseReason } from '../ael/schema';
import { SWITCH } from '../chrome/controls';
import { originLabel } from './Current';
import { readComparison } from './diff';
import { fileLimit } from './task';
import type { Copy } from './words';

function labels({ phrase: t }: Copy) {
  const changes: Record<CommitmentChange, string> = {
    added: t('新增', 'Added'),
    removed: t('移除', 'Removed'),
    changed: t('变更', 'Changed'),
    weakened: t('要求削弱', 'Weakened'),
    strengthened: t('要求加强', 'Strengthened'),
    argument_changed: t('依据变更', 'Rationale changed'),
    assumptions_changed: t('前提变化', 'Assumptions changed'),
    challenge_changed: t('前提争议变化', 'Challenges changed'),
    limits_changed: t('已知限制变化', 'Limits changed'),
  };
  const checks: Record<CheckDisposition, string> = {
    removed: t('已移除', 'Removed'),
    missing_selection: t('计划遗漏', 'Missing from plan'),
    undeclared_selection: t('未声明的检查', 'Undeclared check'),
    needs_reverification: t('需重新验证', 'Reverification required'),
    stale: t('已过期', 'Stale'),
    reusable: t('可增量复用', 'Reusable'),
    verified_within_scope: t('已在范围内验证', 'Verified within scope'),
    refuted: t('发现反例', 'Refuted'),
    conflicting_evidence: t('证据冲突', 'Conflicting evidence'),
    inconclusive: t('证据不足', 'Inconclusive'),
  };
  const reasons: Record<ReuseReason, string> = {
    new: t('新选择', 'New selection'),
    workspace_changed: t('工作区变化', 'Workspace changed'),
    runner_changed: t('运行器变化', 'Runner changed'),
    inputs_changed: t('输入变化', 'Inputs changed'),
    dependency_changed: t('依赖变化', 'Dependencies changed'),
    retry: t('上次未获支持', 'Previously unsupported'),
    reusable: t('指纹一致', 'Matching fingerprint'),
  };
  return { changes, checks, reasons };
}

interface View {
  open: boolean;
  query: string;
  attention: boolean;
  limit: number;
}

function Details({
  diff,
  words,
  view,
  update,
}: {
  diff: EvidenceDiff;
  words: Copy;
  view: View;
  update: (patch: Partial<View>) => void;
}) {
  const { phrase: t } = words;
  const { changes, checks, reasons } = labels(words);
  const { query, attention, limit } = view;
  const match = query.trim().toLocaleLowerCase();
  const rows = diff.checks.filter(
    ({ check: c, disposition, execution }) =>
      (!attention || (disposition !== 'verified_within_scope' && disposition !== 'reusable')) &&
      [
        c.claim,
        c.scope,
        c.verifier,
        c.obligation,
        c.method,
        ...(execution?.changed_packages ?? []),
      ].some((s) => s.toLocaleLowerCase().includes(match)),
  );
  const { from, to, totals: n, graph } = diff;
  const workspace = diff.mode === 'workspace';
  const audit = (v: boolean | null) =>
    v === null ? t('未运行', 'Not run') : v ? t('通过', 'Passed') : t('未通过', 'Failed');
  const coverage = (c: typeof from.coverage) => `${c.supported_scopes} / ${c.scopes}`;
  return (
    <div className="flex min-w-0 flex-col gap-3 pt-3">
      <div className="t-label flex flex-col gap-1.5 text-secondary">
        <span>
          {t('基线', 'Baseline')} · {originLabel(from, words)}
        </span>
        <span>
          {workspace ? t('工作区', 'Workspace') : t('本次', 'Compared run')} ·{' '}
          {originLabel(to, words)}
        </span>
        <span>
          {t('来源记录的独立复核', 'Independent review reported by source')} ·{' '}
          {to.independent_approval === null
            ? t('未核验', 'Unchecked')
            : audit(to.independent_approval)}{' '}
          · {t('浏览器未验签', 'Not authenticated here')}
        </span>
      </div>
      <div className="t-body flex flex-wrap gap-x-5 gap-y-1.5 tabular-nums">
        <span>
          {t('已验证场景', 'Verified cases')} · {coverage(from.coverage)} → {coverage(to.coverage)}
        </span>
        <span>
          {t('已知限制', 'Declared limits')} · {from.declared_gaps} → {to.declared_gaps}
        </span>
        <span>
          {t('主张', 'Claims')} +{n.added_claims} −{n.removed_claims}
        </span>
        <span>
          {t('场景', 'Cases')} +{n.added_scopes} −{n.removed_scopes}
        </span>
        {workspace && (
          <>
            <span>
              {t('逐项已过期', 'Stale checks')}{' '}
              {diff.checks.filter((c) => c.disposition === 'stale').length}
            </span>
            <span>
              {t('需重新验证', 'Reverification required')}{' '}
              {diff.checks.filter((c) => c.disposition === 'needs_reverification').length}
            </span>
          </>
        )}
      </div>
      <div className="t-body flex flex-wrap gap-x-3 gap-y-1.5 tabular-nums">
        <strong>
          {workspace
            ? t('增量预测', 'Incremental forecast')
            : t('实际执行记录', 'Recorded execution')}
        </strong>
        <span>
          {workspace ? t('预计执行', 'To execute') : t('执行', 'Executed')} {n.executions}
        </span>
        <span>
          {workspace ? t('预计共享', 'To share') : t('共享', 'Shared')} {n.shared}
        </span>
        <span>
          {workspace ? t('可复用', 'Reusable') : t('复用', 'Reused')} {n.reused}
        </span>
      </div>
      <div className="t-body flex flex-wrap gap-x-3 gap-y-1.5">
        {workspace && (
          <>
            <span>
              {t('计划审计', 'Plan audit')} · {audit(diff.audit_passed)}
            </span>
            <span>
              {t('意图核对', 'Intent check')} · {audit(diff.intent_passed)}
            </span>
          </>
        )}
        <span>
          {workspace
            ? t('当前证据评估', 'Current evidence assessment')
            : t('采集结果', 'Collection result')}{' '}
          · {audit(to.passed)}
        </span>
        {n.missing_selections > 0 && (
          <strong>
            {t('计划遗漏', 'Missing from plan')} {n.missing_selections}
          </strong>
        )}
        {n.removed_selections > 0 && (
          <strong>
            {t('已移除选择', 'Removed selections')} {n.removed_selections}
          </strong>
        )}
        {n.undeclared_selections > 0 && (
          <strong>
            {t('未声明的检查', 'Undeclared checks')} {n.undeclared_selections}
          </strong>
        )}
        {to.coverage.stale_records > 0 && (
          <strong>
            {t('按整体版本过期的记录', 'Records stale by revision')} {to.coverage.stale_records}
          </strong>
        )}
        {to.coverage.critical_gaps > 0 && (
          <strong>
            {t('关键缺口', 'Critical gaps')} {to.coverage.critical_gaps}
          </strong>
        )}
      </div>
      {graph && (
        <div className="t-label flex flex-wrap gap-x-3 gap-y-1.5">
          <span>
            {t('结构基线', 'Git base')} · {graph.base.slice(0, 12)}
          </span>
          <span>
            {t('签名或验证器漂移', 'Signature or verifier drift')}{' '}
            {graph.verifier_or_signature_drift}
          </span>
          <span>
            {t('锚点变更', 'Pin changes')} {graph.pin_changes}
          </span>
          <span>
            {t('限制变更', 'Limit changes')} {graph.gap_changes}
          </span>
        </div>
      )}
      {diff.changes.map((c) => (
        <details
          className="t-body border-b border-resting pb-1.5"
          key={JSON.stringify([c.claim, c.obligation, c.change])}
        >
          <summary className="cursor-pointer">
            <strong>{changes[c.change]}</strong> · {c.claim} {c.obligation}
          </summary>
          <div className="t-label flex flex-col gap-1.5 pt-2">
            {c.before.length > 0 && <div>− {c.before.join(' · ')}</div>}
            {c.after.length > 0 && <div>+ {c.after.join(' · ')}</div>}
          </div>
        </details>
      ))}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <input
          type="search"
          className="t-label min-w-0 flex-1 border-b border-rail bg-transparent py-1"
          placeholder={t('查找检查或依赖', 'Find a check or dependency')}
          aria-label={t('筛选证据变化', 'Filter evidence changes')}
          defaultValue={query}
          onChange={(e) => update({ query: e.target.value, limit: 12 })}
        />
        <label className="t-label inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            defaultChecked={attention}
            onChange={(e) => update({ attention: e.target.checked, limit: 12 })}
          />
          {t('只看待处理项', 'Needs attention only')}
        </label>
      </div>
      {rows.length === 0 && (
        <p className="t-label text-secondary">
          {t('没有符合筛选条件的检查', 'No matching checks')}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {rows.slice(0, limit).map(({ check: c, execution: x, disposition, before, after }) => (
          <li
            key={JSON.stringify(c)}
            className="t-label flex flex-col gap-1 border-l-2 border-rail pl-2"
          >
            <span>
              <strong>{checks[disposition]}</strong> · {c.claim} / {c.obligation} / {c.scope}
            </span>
            <span className="t-mono-s">
              {c.verifier} · {c.method}
            </span>
            <span>
              {before ? words.state[before] : '—'} → {after ? words.state[after] : '—'}
              {x && (
                <>
                  {' '}
                  · {reasons[x.reason]} {x.changed_packages.join(', ')}
                </>
              )}
            </span>
            {x?.executed_at_revision && (
              <span>
                {t('执行于', 'Executed at')} {x.executed_at_revision.slice(0, 12)}
              </span>
            )}
            {x?.shared_with && (
              <span>
                {t('共享自', 'Shared with')} {x.shared_with.claim} / {x.shared_with.obligation} /{' '}
                {x.shared_with.scope}
              </span>
            )}
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button type="button" className={SWITCH} onClick={() => update({ limit: limit + 25 })}>
          {t('更多检查', 'More checks')}
        </button>
      )}
    </div>
  );
}

export function Comparison({
  ws,
  revision,
  saved,
  words,
}: {
  ws: string;
  revision: string;
  saved?: EvidenceDiff | null;
  words: Copy;
}) {
  const { phrase: t } = words;
  // The narrow and wide shells remount the reader. As with a manually opened
  // report, retain the file in memory for this workspace and revision only.
  const client = useQueryClient();
  const fileKey = ['delivery-comparison', ws, revision];
  type Import = EvidenceDiff | 'invalid' | null;
  const { data: source } = useQuery<Import>({ queryKey: fileKey, queryFn: skipToken, gcTime: 0 });
  const setFile = (value: Import) => client.setQueryData(fileKey, value);
  const invalid = source === 'invalid';
  const file = invalid ? null : source;
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function load(f: File) {
    setReading(true);
    setFile(null);
    try {
      if (f.size > fileLimit) throw new Error('File too large');
      const text = await f.text();
      if (input.current) setFile(readComparison(JSON.parse(text)));
    } catch {
      if (input.current) setFile('invalid');
    } finally {
      setReading(false);
    }
  }
  const local = useMemo(() => {
    if (!saved) return null;
    try {
      return readComparison(saved);
    } catch {
      return null;
    }
  }, [saved]);
  const diff = file ?? local;
  const viewKey = [
    'delivery-comparison-view',
    ws,
    revision,
    !!file,
    diff?.mode,
    diff?.from.revision,
    diff?.to.revision,
    diff?.to.collected_at,
  ];
  const initial: View = { open: !!file, query: '', attention: true, limit: 12 };
  const { data: view = initial } = useQuery<View>({
    queryKey: viewKey,
    queryFn: skipToken,
    gcTime: 0,
  });
  const update = (patch: Partial<View>) =>
    client.setQueryData<View>(viewKey, (old = initial) => ({ ...old, ...patch }));
  return (
    <section aria-label={t('证据变化', 'Evidence diff')} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <input
          type="file"
          hidden
          ref={input}
          aria-label={t('证据差异文件', 'Evidence diff file')}
          accept=".json,application/json"
          disabled={reading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void load(f);
          }}
        />
        <button
          className="t-label underline underline-offset-2"
          type="button"
          disabled={reading}
          onClick={() => input.current?.click()}
        >
          {t('打开证据差异', 'Open evidence diff')}
        </button>
        {file && (
          <button type="button" className={SWITCH} onClick={() => setFile(null)}>
            {t('关闭导入的差异', 'Close imported diff')}
          </button>
        )}
      </div>
      {(invalid || (!!saved && !local)) && (
        <p role="alert">{t('证据差异文件无效', 'Invalid evidence diff')}</p>
      )}
      {diff && (
        <details
          key={JSON.stringify(viewKey)}
          open={view.open}
          onToggle={(e) => {
            if (view.open !== e.currentTarget.open) update({ open: e.currentTarget.open });
          }}
          className="border-l-2 border-rail pl-3"
        >
          <summary
            className="t-strong cursor-pointer"
            onClickCapture={(event) => {
              // A layout change can replace the details element before its
              // queued toggle event. Save the activation before the remount.
              event.preventDefault();
              client.setQueryData<View>(viewKey, (old = initial) => ({ ...old, open: !old.open }));
            }}
          >
            {file
              ? t('导入的差异', 'Imported diff')
              : t('相比上一次交付', 'Since the previous delivery')}
            {' · '}
            {diff.mode === 'workspace'
              ? t('工作区预测', 'Workspace forecast')
              : t('两次运行', 'Two collected runs')}
            {!file && (
              <span className="t-label ml-2 underline underline-offset-2">
                {t('查看本次变更', 'View changes')}
              </span>
            )}
          </summary>

          <Details diff={diff} words={words} view={view} update={update} />
        </details>
      )}
    </section>
  );
}
