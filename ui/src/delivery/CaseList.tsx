import {
  CaretDownIcon,
  CaretRightIcon,
  CheckCircleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AssuranceReport, ClaimAssessment } from '../ael/schema';
import { Path } from '../atoms';
import { SWITCH } from '../chrome/controls';
import { criticalGap } from '../review/assurance';
import type { Example, TaskNote } from '../review/inspection';
import { type Filter, filters, visibleClaims } from './assessment';
import { exampleCase, exampleLimit } from './examples';
import type { Copy } from './words';

interface Cases {
  ws: string;
  report: AssuranceReport;
  task?: TaskNote;
  example?: Example;
  loaded: boolean;
  focus?: string;
  words: Copy;
  title: (claim: ClaimAssessment) => string;
  inspect: (claim: string) => void;
}

function Requirement({
  row,
  report,
  loaded,
  example,
  words,
  inspect,
}: Pick<Cases, 'report' | 'loaded' | 'example' | 'words' | 'inspect'> & { row: ClaimAssessment }) {
  const { phrase: t, state, gap } = words;
  const obligations = [...row.obligations].sort((a, b) => Number(b.critical) - Number(a.critical));
  return (
    <div className="flex min-w-0 flex-col gap-3 pb-4">
      <details className="t-label">
        <summary className="cursor-pointer">{t('原始要求', 'Original requirement')}</summary>
        <p className="t-body mt-1 text-secondary">{row.statement}</p>
        <Path soft path={row.claim} className="t-mono-s" />
      </details>
      {row.declared_gaps?.map((gap) => (
        <p key={gap}>
          <strong>{t('尚未覆盖', 'Not covered')}</strong> · {exampleLimit(example, gap, words)}
        </p>
      ))}
      {!!row.assumptions.length && (
        <p>
          {t('适用前提', 'Assumptions')} · {row.assumptions.join(', ')}
        </p>
      )}
      {!!row.challenged_assumptions.length && (
        <p>
          {t('有争议的前提', 'Disputed assumptions')} · {row.challenged_assumptions.join(', ')}
        </p>
      )}
      {!obligations.length && (
        <p className="t-body">
          {t('这项要求尚未指定验证场景。', 'No test cases have been defined for this requirement.')}
        </p>
      )}
      {obligations.map((o) => {
        const wording = exampleCase(example, row.claim, o.id, words);
        return (
          <section
            className="flex min-w-0 flex-col gap-2 border-l-2 border-resting bg-raised px-3 py-3"
            key={o.id}
          >
            <h4 className="t-strong">{wording?.question ?? o.property}</h4>
            {o.scopes.map((s) => {
              const detail = loaded && s.status === 'verified_within_scope' && wording?.result;
              const gaps = [...new Set(s.checks.flatMap((check) => check.gaps))];
              return (
                <div className="flex min-w-0 flex-col gap-1.5" key={s.scope}>
                  <div className="t-label flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <strong className="text-ink">
                      {loaded ? state[s.status] : t('待检查', 'Planned')}
                    </strong>
                    {o.critical && <span>{t('关键要求', 'Critical')}</span>}
                    {loaded && gaps.map((g) => <span key={g}>{gap[g]}</span>)}
                  </div>
                  {detail && <p>{detail}</p>}
                  {!s.checks.length && <p>{t('未指定检查方法', 'No check defined')}</p>}
                  <details className="t-label">
                    <summary className="cursor-pointer">
                      {t('检查方法与记录', 'Check and records')}
                    </summary>
                    <div className="flex min-w-0 flex-col gap-1.5 py-2">
                      {wording && <p className="t-body">{o.property}</p>}
                      <span>
                        {t('适用场景', 'Case')} · <Path soft path={s.scope} />
                      </span>
                      {s.checks.map((check) => (
                        <div
                          key={JSON.stringify([check.method, check.verifier])}
                          className="flex flex-col gap-1"
                        >
                          <p className="t-body">{check.argument}</p>
                          <Path soft className="t-mono" path={check.verifier} />
                          <span>
                            {check.method} · {loaded ? state[check.status] : t('待检查', 'Planned')}
                          </span>
                          {check.observations.map((index) => {
                            const obs = report.observations[index];
                            if (!obs) return null;
                            const { record: r } = obs;
                            const result = {
                              supports: t('支持', 'Supports'),
                              refutes: t('反例', 'Refutes'),
                              inconclusive: t('无法判断', 'Inconclusive'),
                            };
                            return (
                              <div
                                className="flex flex-col gap-1 border-t border-resting pt-1"
                                key={index}
                              >
                                <strong>
                                  {result[r.result]} ·{' '}
                                  {obs.validity === 'current'
                                    ? t('运行时有效', 'Current at evaluation')
                                    : t('已过期', 'Out of date')}
                                </strong>
                                <span>
                                  {t('执行者', 'Producer')} · {r.producer}
                                </span>
                                {r.reviewer && (
                                  <span>
                                    {t('报告中的审阅者', 'Named reviewer')} · {r.reviewer}
                                  </span>
                                )}
                                <Path soft className="t-mono-s" path={r.artifact} />
                                {Object.entries(r.mutations ?? {}).map(([name, result]) => (
                                  <span key={name}>
                                    {name} · {result}
                                  </span>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              );
            })}
          </section>
        );
      })}
      <button type="button" className={`${SWITCH} self-start`} onClick={() => inspect(row.claim)}>
        {t('在证据矩阵中查看', 'Inspect in matrix')} ↗
      </button>
    </div>
  );
}

interface Selection {
  query: string;
  filter: Filter;
  expanded: string[];
  limit: number;
}

const pageSize = 8;

export function CaseList(props: Cases) {
  const {
    ws,
    report,
    words: { phrase: t, state },
    loaded,
    task,
    focus,
    title,
  } = props;
  const client = useQueryClient();
  const key = ['delivery-cases', ws, report.revision, task?.claims, focus, loaded];
  const initial: Selection = {
    query: focus ?? '',
    limit: pageSize,
    filter: focus
      ? 'all'
      : task
        ? 'task'
        : loaded &&
            report.claims.some(
              (c) => c.status !== 'verified_within_scope' || c.declared_gaps?.length,
            )
          ? 'attention'
          : 'all',
    expanded: focus ? [focus] : (task?.claims.slice(0, 1) ?? []),
  };
  const { data: view = initial } = useQuery<Selection>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: 0,
  });
  const update = (patch: Partial<Selection>) =>
    client.setQueryData<Selection>(key, (old = initial) => ({ ...old, ...patch }));
  const labels: Record<Filter, string> = {
    task: t('本次任务', 'This task'),
    attention: t('待处理', 'Needs attention'),
    supported: t('已验证', 'Verified'),
    all: t('全部', 'All'),
  };
  const items = visibleClaims(report, task, view.filter, view.query, (claim) =>
    [
      title(claim),
      ...claim.obligations.map(
        (o) => exampleCase(props.example, claim.claim, o.id, props.words)?.question,
      ),
    ].join(' '),
  );
  return (
    <section aria-label={t('逐项核对', 'Requirements')} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="t-subtitle">{t('逐项核对', 'Requirements')}</h2>
        <div className="flex flex-wrap gap-x-1 gap-y-1.5">
          {filters
            .filter((f) => f === 'all' || (f === 'task' ? !!task : loaded))
            .map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={view.filter === f}
                data-pressed={view.filter === f ? '' : undefined}
                className={SWITCH}
                onClick={() => update({ filter: f, limit: pageSize })}
              >
                {labels[f]}
              </button>
            ))}
        </div>
      </div>
      <input
        type="search"
        aria-label={t('搜索要求和场景', 'Search requirements and cases')}
        placeholder={t('搜索要求和场景', 'Search requirements and cases')}
        defaultValue={view.query}
        className="t-body w-full min-w-0 border border-resting bg-raised px-3 py-1.5"
        onChange={(e) => update({ query: e.target.value, limit: pageSize })}
      />
      <div className="divide-y divide-resting border-y border-resting">
        {!items.length && (
          <p className="t-label py-3">{t('没有匹配的要求', 'No matching requirements')}</p>
        )}
        {items.slice(0, view.limit).map((c) => {
          const open = view.expanded.includes(c.claim);
          const passed = c.status === 'verified_within_scope';
          const Toggle = open ? CaretDownIcon : CaretRightIcon;
          return (
            <article key={c.claim}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    update({
                      expanded: open
                        ? view.expanded.filter((k) => k !== c.claim)
                        : [...view.expanded, c.claim],
                    })
                  }
                  className="flex w-full min-w-0 justify-between gap-2 py-3 text-left hover:bg-selection"
                >
                  <span className="flex min-w-0 items-start gap-2">
                    <Toggle size={14} className="mt-1 shrink-0" aria-hidden />
                    <span className="t-strong">{title(c)}</span>
                  </span>
                  <span className="t-label flex max-w-[44%] shrink-0 items-start gap-1 text-right">
                    {loaded &&
                      (passed ? (
                        <CheckCircleIcon
                          size={15}
                          className="mt-0.5 shrink-0 text-layer-behavior"
                          aria-hidden
                        />
                      ) : (
                        <WarningCircleIcon
                          size={15}
                          className="mt-0.5 shrink-0 text-layer-reasoning"
                          aria-hidden
                        />
                      ))}
                    <span>
                      {loaded && criticalGap(c) ? t('关键 · ', 'Critical · ') : ''}
                      {c.declared_gaps?.length && !(loaded && passed)
                        ? t('有未覆盖项 · ', 'Has limits · ')
                        : ''}
                      {loaded && passed && c.declared_gaps?.length
                        ? t('已测场景通过，仍有未覆盖项', 'Passed with limits')
                        : !c.obligations.length
                          ? t('未设场景', 'No cases')
                          : loaded
                            ? state[c.status]
                            : t('待检查', 'Planned')}
                    </span>
                  </span>
                </button>
              </h3>
              {open && <Requirement {...props} row={c} />}
            </article>
          );
        })}
      </div>
      {items.length > view.limit && (
        <button
          type="button"
          className={`${SWITCH} self-start`}
          onClick={() => update({ limit: view.limit + pageSize })}
        >
          {t('查看更多要求', 'Show more requirements')}
        </button>
      )}
    </section>
  );
}
