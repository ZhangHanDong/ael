import type { EvidencePoint } from '../ael/schema';
import type { useCurrent } from '../review/current';
import type { Copy } from './words';

export function originLabel(origin: EvidencePoint, { phrase: t }: Copy) {
  const date = origin.collected_at ? new Date(origin.collected_at * 1000) : null;
  return [
    origin.commit?.slice(0, 10) || origin.revision.slice(0, 12),
    origin.dirty ? t('含未提交修改', 'Uncommitted changes') : '',
    origin.platform,
    date && Number.isFinite(date.getTime())
      ? `${date.toISOString().replace('T', ' ').slice(0, 19)} UTC`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function Current({ run, words }: { run: ReturnType<typeof useCurrent>; words: Copy }) {
  const { phrase: t } = words;
  if (run.state === 'none') return null;
  const labels = {
    unavailable: t('无法读取本机交付记录', 'Local delivery unavailable'),
    collecting: t('正在采集，当前交付待确认', 'Collection in progress · delivery pending'),
    failed: t('最近一次采集失败', 'Latest collection failed'),
    changed: t('受检输入已变化，当前交付待重验', 'Inputs changed · revalidation required'),
    blocked: t('结构检查阻断了当前评估', 'Structural checks blocked assessment'),
    unknown: t('受检输入尚未核实', 'Input match unknown'),
    matching: t('受检输入一致 · 工具链待复核', 'Inputs match · toolchain not rechecked'),
  };
  const last = run.latest;
  return (
    <section
      aria-label={t('本机采集', 'Local collection')}
      className="flex min-w-0 flex-col gap-1.5 border-l-2 border-rail pl-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5">
        <strong
          className={run.state === 'matching' ? 't-strong' : 't-strong text-layer-reasoning'}
          aria-live="polite"
        >
          {labels[run.state]}
        </strong>
        <button
          type="button"
          className="t-label underline underline-offset-2"
          disabled={run.isFetching}
          onClick={() => void run.refresh()}
        >
          {t('刷新记录', 'Refresh results')}
        </button>
      </div>
      {last && (
        <div className="t-label flex flex-wrap gap-x-2 gap-y-1.5 text-secondary">
          <span>
            {t('最近完整运行', 'Last completed run')} · {originLabel(last.origin, words)}
          </span>
          {run.state !== 'matching' && (
            <span>
              {t('当时已验证', 'Previously verified')} {last.report.coverage.supported_scopes} /{' '}
              {last.report.coverage.scopes}
              {' · '}
              {t('当前待复核记录', 'Records pending review')} {last.report.observations.length}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
