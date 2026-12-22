import { publishedDelivery } from '../ael/published';
import { originLabel } from './Current';
import type { Copy } from './words';

export const publication =
  import.meta.env.VITE_STATIC_DOCS === '1'
    ? publishedDelivery(import.meta.env.VITE_AEL_DELIVERY, import.meta.env.VITE_AEL_SITE_SHA)
    : null;

export function CiResults({ words }: { words: Copy }) {
  const { phrase: t } = words;
  if (!publication)
    return (
      <p className="t-label text-secondary">
        {t('此版本没有可用的 CI 摘要', 'No CI summary for this build')}
      </p>
    );
  const { origin, run, attempt, baseline, executions, shared, reused } = publication;
  const url = 'https://github.com/ZhangHanDong/ael';
  return (
    <section
      aria-label={t('本次 CI 自检', 'CI self-check')}
      className="flex min-w-0 flex-col gap-3 border-y border-rail py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <h2 className="t-subtitle">{t('本次 CI 自检', 'CI self-check')}</h2>
        <a
          className="t-label underline underline-offset-2"
          href={`${url}/actions/runs/${run}/attempts/${attempt}`}
        >
          {t('查看 CI 运行', 'View CI run')} ↗
        </a>
      </div>
      <div className="t-label text-secondary">{originLabel(origin, words)}</div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border border-resting bg-raised px-4 py-3 tabular-nums">
        <div>
          <div className="t-caps">{t('声明的场景已通过', 'Declared cases passed')}</div>
          <strong className="t-subtitle text-layer-behavior">
            {origin.coverage.supported_scopes} / {origin.coverage.scopes}
          </strong>
        </div>
        <div>
          <div className="t-caps">{t('已知限制', 'Declared limits')}</div>
          <strong className="t-subtitle text-layer-reasoning">{origin.declared_gaps}</strong>
        </div>
        <div>
          <div className="t-caps">{t('独立发布审批', 'Release approval')}</div>
          <strong className="t-strong">{t('未核验双签名', 'Dual signatures unchecked')}</strong>
        </div>
      </div>
      <details className="t-body">
        <summary className="cursor-pointer">
          {t('与归档基线对比', 'Compare with archive')} · {baseline.commit.slice(0, 7)}
        </summary>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 tabular-nums">
          <span>
            {t('主张', 'Claims')} +{publication.added_claims} / −{publication.removed_claims}
          </span>
          <span>
            {t('场景', 'Cases')} +{publication.added_scopes} / −{publication.removed_scopes}
          </span>
          <span>
            {t('已知限制', 'Declared limits')} {baseline.declared_gaps} → {origin.declared_gaps}
          </span>
          <span>
            {t('过期记录', 'Stale records')} {origin.coverage.stale_records}
          </span>
        </div>
        <div className="t-label mt-2 text-secondary">
          {t('本次执行', 'Executed')} {executions} · {t('共享', 'Shared')} {shared} ·{' '}
          {t('复用', 'Reused')} {reused}
        </div>
      </details>
      <div className="t-label text-secondary">
        {t('逐项结果尚未载入', 'Case details not loaded')}
      </div>
    </section>
  );
}
