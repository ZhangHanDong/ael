import {
  ArrowRightIcon,
  CheckCircleIcon,
  FileArrowUpIcon,
  FileTextIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { checkQuery, staticDemo, useGraph } from '../ael/api';
import type { AssuranceReport, ClaimAssessment } from '../ael/schema';
import { carried, shellSearch } from '../ael/search';
import { Document, DocumentRow } from '../app/document';
import { ErrorMessage } from '../app/states';
import { SEGMENT, SEGMENTS, SWITCH } from '../chrome/controls';
import { type Example, useInspection } from '../review/inspection';
import { Lane } from '../review/parts';
import { assess } from './assessment';
import { CaseList } from './CaseList';
import { CiResults, publication } from './CiResults';
import { Comparison } from './Comparison';
import { Current } from './Current';
import {
  comparisons,
  exampleName,
  examples,
  exampleTask,
  exampleTitle,
  loadExample,
} from './examples';
import { type Assessment, download, outstanding, summaryText } from './summary';
import { TaskEditor } from './TaskEditor';
import { fileLimit, readDelivery, taskFile } from './task';
import { type Copy, copy, type Language, language } from './words';

const actionLink =
  't-label inline-flex items-center gap-1 underline decoration-accent underline-offset-2';
const keep = (prev: unknown) => carried(shellSearch.parse(prev));

function Verdict({
  report,
  review,
  words,
  loaded,
}: {
  report: AssuranceReport;
  review: Assessment;
  words: Copy;
  loaded: boolean;
}) {
  const { verdict, action, phrase: t } = words;
  const { project, quality, outcome } = review;
  const complete = outcome === 'complete';
  const Icon = !loaded ? FileTextIcon : complete ? CheckCircleIcon : WarningCircleIcon;
  const risks = outstanding(report, review, words);
  return (
    <section
      aria-label={t('项目结论', 'Project verdict')}
      className="flex flex-col gap-3 border-y border-rail py-4"
    >
      <div aria-live="polite" className="flex items-start gap-3">
        <Icon
          weight="duotone"
          size={30}
          aria-hidden
          className={`shrink-0 ${!loaded ? 'text-secondary' : complete ? 'text-layer-behavior' : 'text-layer-reasoning'}`}
        />
        <div className="min-w-0">
          <h2 className="t-subtitle">{verdict[outcome]}</h2>
          <p className="t-body mt-1 text-secondary">{action[outcome]}</p>
        </div>
      </div>
      {loaded && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border border-resting bg-raised px-4 py-3">
            <div>
              <div className="t-caps">{t('全项目已验证场景', 'Project cases verified')}</div>
              <div className="t-subtitle tabular-nums">
                {project.scopes
                  ? `${project.supported} / ${project.scopes}`
                  : t('未设场景', 'No cases defined')}
              </div>
            </div>
            <div>
              <div className="t-caps">{t('独立发布审批', 'Release approval')}</div>
              <p className="t-strong">{t('浏览器未认证签名', 'Signatures not verified here')}</p>
            </div>
          </div>
          {risks.length > 0 && (
            <section
              aria-label={t('仍需关注', 'Needs attention')}
              className="flex min-w-0 flex-col gap-2"
            >
              <h3 className="t-strong">{t('仍需关注', 'Needs attention')}</h3>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                {risks.map(([n, label]) => (
                  <li key={label} className="t-body">
                    <strong className="text-layer-reasoning tabular-nums">{n}</strong> {label}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <details className="t-label">
            <summary className="cursor-pointer">
              {t('验证依据与适用范围', 'Basis and limits')}
            </summary>
            <div className="flex flex-col gap-2 pt-2">
              <Lane label={t('运行指纹', 'Run ID')}>
                <span className="t-mono">{report.revision}</span>
              </Lane>
              <Lane label={t('本次记录', 'Run records')}>
                {t('运行时有效', 'Current at evaluation')} {quality.current} ·{' '}
                {t('不同日志引用', 'Distinct artifact references')} {quality.artifacts}
              </Lane>
              <Lane label={t('独立复核', 'Review')}>
                {t('未填写审阅者', 'No reviewer listed')} {quality.unreviewed} ·{' '}
                {t('审阅者与执行者不同', 'Different reviewer named')} {quality.separate}
              </Lane>
              <Lane label={t('运行结果', 'Run result')}>
                {report.passed
                  ? t('报告记为通过', 'Reported pass')
                  : t('报告记为未通过', 'Reported failure')}{' '}
                ·{' '}
                {report.require_complete
                  ? t('要求完整覆盖', 'Complete coverage required')
                  : t('允许部分覆盖', 'Partial coverage allowed')}
              </Lane>
              <p>
                {t(
                  '文件里的结果只适用于所记录的运行。当前工作区是否相同、原始要求是否完整，仍需复核。',
                  'These results describe the saved run. The current checkout and completeness of the original requirements still need review.',
                )}
              </p>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

function Reader({
  ws,
  current,
  at,
  words,
}: {
  ws: string;
  current: AssuranceReport;
  at?: string;
  words: Copy;
}) {
  const { phrase: t } = words;
  const graph = useGraph(ws);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const client = useQueryClient();
  const failureKey = ['delivery-file-error', ws];
  type Problem = 'file' | 'archive' | 'large' | null;
  const { data: error } = useQuery<Problem>({
    queryKey: failureKey,
    queryFn: skipToken,
    gcTime: 0,
  });
  const setError = (value: Problem) => client.setQueryData(failureKey, value);
  const [editing, setEditing] = useState(false);
  const {
    snapshot,
    report,
    automatic,
    local,
    task: note,
    source: original,
    errors,
    beginRead,
    example,
    setSnapshot,
    update,
  } = useInspection(ws, current, true);
  const loaded = snapshot !== null || !!automatic;
  const task = example ? exampleTask(example, report, words) : note;
  const review = assess(report, loaded, task, errors);
  const focus = report.claims.find((c) => c.claim === at)?.claim;
  const title = (c: ClaimAssessment) =>
    exampleTitle(example, c.claim, words) ??
    (example ? c.statement : graph.get(c.claim)?.entity.title || c.statement);
  const choices = comparisons(ws, words);
  const canShowExamples =
    staticDemo && import.meta.env.VITE_STATIC_DOCS === '1' && (ws === 'self' || choices.length > 0);
  const showCI = canShowExamples && ws === 'self' && !loaded;
  const open = async (source: File | Example) => {
    const signal = beginRead();
    setEditing(false);
    setLoading(true);
    setError(null);
    try {
      if (typeof source === 'string') {
        const run = await loadExample(ws, source, signal);
        if (signal.aborted) return;
        exampleTask(source, run, words);
        setSnapshot(run, { example: source });
      } else {
        if (source.size > fileLimit) {
          setSnapshot(null);
          setError('large');
          return;
        }
        const text = await source.text();
        if (signal.aborted) return;
        const data = readDelivery(JSON.parse(text), current);
        setSnapshot(data.report, { task: data.task, errors: data.errors, source: data.source });
      }
    } catch {
      if (signal.aborted) return;
      setSnapshot(null);
      setError(typeof source === 'string' ? 'archive' : 'file');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };
  const inspect = (id: string) => {
    update({ filter: 'All', query: id, open: true, expanded: [id] });
    void navigate({ to: '/w/$ws/assurance', params: { ws }, search: keep });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <input
          type="file"
          hidden
          ref={input}
          aria-label={t('验证报告文件', 'Delivery file')}
          accept=".json,application/json"
          disabled={loading}
          onChange={(event) => {
            const f = event.target.files?.[0];
            event.target.value = '';
            if (f) void open(f);
          }}
        />
        <button
          type="button"
          className={`${SWITCH} gap-1.5 px-3 py-1`}
          data-pressed=""
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          <FileArrowUpIcon size={15} aria-hidden />
          {loading
            ? t('读取中…', 'Reading…')
            : snapshot
              ? t('更换报告', 'Replace report')
              : t('打开报告', 'Open report')}
        </button>
        {canShowExamples &&
          (!loaded || example) &&
          (ws === 'self' ? (
            !example && (
              <button
                type="button"
                className={`${SWITCH} py-1`}
                disabled={loading}
                onClick={() => void open('ael')}
              >
                {t('查看自检示例', 'Open self-check example')}
              </button>
            )
          ) : (
            <span className={SEGMENTS}>
              {choices.map(([k, label]) => (
                <button
                  type="button"
                  key={k}
                  className={SEGMENT}
                  aria-pressed={example === k}
                  data-pressed={example === k ? '' : undefined}
                  disabled={loading}
                  onClick={() => void open(k)}
                >
                  {label}
                </button>
              ))}
            </span>
          ))}
        {canShowExamples && (ws === 'relax' || ws === 'relax-lab') && (
          <Link
            className={actionLink}
            to="/w/$ws"
            params={{ ws: ws === 'relax' ? 'relax-lab' : 'relax' }}
            search={(prev) => ({ ...keep(prev), view: 'delivery' })}
            hash={t('zh', '')}
          >
            {ws === 'relax'
              ? t('查看双域隔离与编译器对照', 'Explore isolation and compiler comparisons')
              : t('返回热重载案例', 'Back to live edits')}
            <ArrowRightIcon aria-hidden />
          </Link>
        )}
        {loaded && (
          <>
            <button
              type="button"
              className={`${SWITCH} py-1`}
              disabled={loading}
              onClick={() => {
                const text = summaryText(report, review, task, example, words, !!automatic);
                download(
                  new Blob([text], { type: 'text/plain;charset=utf-8' }),
                  'ael-delivery.txt',
                );
              }}
            >
              {t('导出摘要', 'Save summary')}
            </button>
            {snapshot && (
              <button
                type="button"
                className={actionLink}
                disabled={loading}
                onClick={() => {
                  setEditing(false);
                  setError(null);
                  setSnapshot(null);
                }}
              >
                {t('关闭报告', 'Close report')}
              </button>
            )}
          </>
        )}
      </div>
      {canShowExamples && ws === 'relax-lab' && (!loaded || example) && (
        <p className="t-label">
          {t(
            '这里单独统计四个场景。原热重载报告的 8 / 9 仍按当时的检查范围展示。',
            'These four cases have their own scope. The earlier live-edit report retains its original 8 / 9.',
          )}{' '}
          <a className={actionLink} href={`${import.meta.env.BASE_URL}docs/relax-lab/`}>
            {t('查看逐步读数与复现方法', 'See the readings and reproduce the run')}
          </a>
        </p>
      )}
      {error && (
        <p role="alert" className="t-body border-l-2 border-rail pl-2">
          {error === 'large'
            ? t('文件超过 16 MiB。', 'File exceeds 16 MiB.')
            : error === 'file'
              ? t(
                  '文件无效，或与当前要求不匹配。',
                  'Invalid file or a different verification plan.',
                )
              : t(
                  '示例无法载入，或与当前要求不匹配。',
                  'Example unavailable or incompatible with this plan.',
                )}
        </p>
      )}
      {!snapshot && <Current run={local} words={words} />}
      {loaded && (
        <div className="t-label flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {example ? (
            <>
              <strong>
                {t('历史示例', 'Archived example')} · {exampleName(example)} · macOS
              </strong>
              <a
                className={actionLink}
                href={
                  example === 'ael'
                    ? `https://github.com/ZhangHanDong/ael/commit/${examples.ael.commit}`
                    : `${import.meta.env.BASE_URL}docs/${examples[example].ws}/`
                }
              >
                {examples[example].commit} ↗
              </a>
            </>
          ) : automatic ? (
            <strong>{t('本机采集的报告', 'Local run report')}</strong>
          ) : (
            <strong>{t('导入的报告', 'Imported report')}</strong>
          )}
          <span className="t-mono-s" title={report.revision}>
            {report.revision.slice(0, 12)}
          </span>
        </div>
      )}
      {showCI && <CiResults words={words} />}
      {!(showCI && publication) && (
        <Verdict report={report} review={review} words={words} loaded={loaded} />
      )}
      <Comparison
        ws={ws}
        revision={current.revision}
        saved={snapshot ? null : automatic?.comparison}
        words={words}
      />
      {snapshot && !editing && (
        <section className="flex flex-col gap-2">
          {task && review.task && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1.5">
                <h2 className="t-subtitle">{t('本次任务', 'Task')}</h2>
                <span className="t-strong">
                  {review.task.complete
                    ? t('任务内场景全部通过', 'All task cases passed')
                    : t('任务仍需核对', 'Task needs review')}{' '}
                  · {review.task.supported} / {review.task.scopes}
                </span>
              </div>
              <p className="t-lead whitespace-pre-wrap">{task.request}</p>
              <p className="t-body whitespace-pre-wrap">
                <strong>{t('做了什么', 'What changed')}</strong> · {task.changes}
              </p>
              <p className="t-label">
                {example
                  ? t('范围来自示例说明', 'Scope from the example')
                  : t(
                      '需求、变更与范围由任务提供者填写',
                      'Request, changes and scope supplied by the author',
                    )}
              </p>
              {review.task.unplanned > 0 && (
                <p>
                  {t('任务中未定义场景的要求', 'Task requirements without cases')} ·{' '}
                  {review.task.unplanned}
                </p>
              )}
            </>
          )}
          {!example && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <button type="button" className={SWITCH} onClick={() => setEditing(true)}>
                {task ? t('编辑任务', 'Edit task') : t('添加任务说明', 'Add task details')}
              </button>
              {task && original && (
                <button
                  type="button"
                  className={SWITCH}
                  onClick={() => {
                    try {
                      download(taskFile(original, task), 'ael-delivery.json');
                      setError(null);
                    } catch {
                      setError('large');
                    }
                  }}
                >
                  {t('保存任务与原报告', 'Save task and report')}
                </button>
              )}
              {task && (
                <button
                  type="button"
                  className={actionLink}
                  onClick={() => {
                    setError(null);
                    setSnapshot(report, { errors, source: original });
                  }}
                >
                  {t('移除任务说明', 'Remove task details')}
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {editing && (
        <TaskEditor
          report={report}
          task={task}
          focus={focus}
          title={title}
          words={words}
          save={(newTask) => {
            setSnapshot(report, { task: newTask, errors, source: original });
            setError(null);
            setEditing(false);
          }}
          cancel={() => setEditing(false)}
        />
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <Link className={actionLink} to="/w/$ws/assurance" params={{ ws }} search={keep}>
          {t('完整证据矩阵', 'Full evidence matrix')} <ArrowRightIcon size={13} aria-hidden />
        </Link>
        {!staticDemo && (
          <Link className={actionLink} to="/w/$ws/change" params={{ ws }} search={keep}>
            {t('当前工作区变更', 'Current workspace changes')} ↗
          </Link>
        )}
        {example && (
          <a
            className={actionLink}
            href={`${import.meta.env.BASE_URL}docs/runs/${example}.json`}
            download="report.json"
          >
            {t('下载示例报告', 'Download example')}
          </a>
        )}
      </div>
      <CaseList
        key={JSON.stringify([report.revision, focus, task?.claims, loaded, automatic?.generation])}
        ws={ws}
        focus={focus}
        task={task}
        example={example}
        loaded={loaded}
        report={report}
        title={title}
        words={words}
        inspect={inspect}
      />
    </div>
  );
}

export function Delivery({ ws, at }: { ws: string; at?: string }) {
  const client = useQueryClient();
  const key = ['delivery-language'];
  const { data: lang = language() } = useQuery<Language>({
    queryKey: key,
    queryFn: skipToken,
    initialData: language,
    gcTime: Infinity,
  });
  const words = copy(lang);
  const { phrase: t } = words;
  const { data, error } = useQuery({
    ...checkQuery(ws, staticDemo ? {} : { assurance: true }),
    refetchInterval: (q) =>
      !staticDemo &&
      (q.state.error || q.state.data?.status !== 'evaluated' || !q.state.data.assurance)
        ? 10_000
        : false,
  });
  const current =
    data?.status === 'evaluated' && !data.diagnostics.some((d) => d.severity === 'error')
      ? data.assurance
      : undefined;
  const name = t('交付报告', 'Delivery report');
  return (
    <Document label={name}>
      <DocumentRow
        main={
          <div lang={lang} className="flex min-w-0 flex-col gap-4 [overflow-wrap:anywhere]">
            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <h1 className="t-title">{name}</h1>
              <div className={SEGMENTS}>
                {(['zh', 'en'] as const).map((locale) => (
                  <button
                    key={locale}
                    type="button"
                    className={SEGMENT}
                    lang={locale}
                    aria-pressed={lang === locale}
                    data-pressed={lang === locale ? '' : undefined}
                    onClick={() => client.setQueryData(key, locale)}
                  >
                    {locale === 'zh' ? '中文' : 'English'}
                  </button>
                ))}
              </div>
            </header>
            {error ? (
              <ErrorMessage error={error} />
            ) : !data ? (
              <p>{t('正在读取验证计划…', 'Reading the plan…')}</p>
            ) : current ? (
              <Reader
                key={JSON.stringify([ws, current.revision])}
                ws={ws}
                current={current}
                at={at}
                words={words}
              />
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="t-lead">
                  {data.status === 'readonly_spec_blocked' ||
                  data.diagnostics.some((d) => d.severity === 'error')
                    ? t(
                        '结构检查有发现，无法生成交付结论。',
                        'Structural findings prevent an assessment.',
                      )
                    : t(
                        '当前工作区尚未提供验证计划。',
                        'No verification plan is available for this workspace.',
                      )}
                </p>
                <Link to="/w/$ws/check" params={{ ws }} className={actionLink} search={keep}>
                  {t('查看健康检查', 'Open Health check')}
                </Link>
              </div>
            )}
          </div>
        }
      />
    </Document>
  );
}
