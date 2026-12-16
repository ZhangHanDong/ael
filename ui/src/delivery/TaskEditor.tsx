import { useState } from 'react';
import type { AssuranceReport, ClaimAssessment } from '../ael/schema';
import { SWITCH } from '../chrome/controls';
import type { TaskNote } from '../review/inspection';
import { visibleClaims } from './assessment';
import { checkTask } from './task';
import type { Copy } from './words';

export function TaskEditor({
  report,
  task,
  focus,
  title,
  words: { phrase: t },
  save,
  cancel,
}: {
  report: AssuranceReport;
  task?: TaskNote;
  focus?: string;
  title: (claim: ClaimAssessment) => string;
  words: Copy;
  save: (task: TaskNote) => void;
  cancel: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(task?.claims ?? (focus ? [focus] : []));
  const [error, setError] = useState(false);
  const choices = visibleClaims(report, task, 'all', query, title);
  const field = 't-body w-full min-w-0 border border-resting bg-raised p-2';
  return (
    <form
      className="flex flex-col gap-3 border border-rail p-4"
      aria-label={t('任务信息', 'Task details')}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
          const value = checkTask(
            {
              revision: report.revision,
              request: form.get('request'),
              changes: form.get('changes'),
              claims: selected,
            },
            report,
          );
          save(value);
        } catch {
          setError(true);
        }
      }}
    >
      <label className="t-strong">
        {t('原始要求', 'Original request')}
        <textarea
          required
          name="request"
          maxLength={8000}
          rows={2}
          className={field}
          defaultValue={task?.request}
        />
      </label>
      <label className="t-strong">
        {t('做了什么', 'What changed')}
        <textarea
          required
          name="changes"
          maxLength={8000}
          rows={2}
          className={field}
          defaultValue={task?.changes}
        />
      </label>
      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend className="t-strong">{t('关联要求', 'Related requirements')}</legend>
        <input
          className={field}
          type="search"
          aria-label={t('查找要求', 'Find requirements')}
          placeholder={t('查找要求', 'Find requirements')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="max-h-44 overflow-auto border-y border-resting">
          {choices.map((c) => (
            <label className="flex items-baseline gap-2 p-1.5 hover:bg-selection" key={c.claim}>
              <input
                type="checkbox"
                checked={selected.includes(c.claim)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSelected((before) =>
                    checked ? [...before, c.claim] : before.filter((key) => key !== c.claim),
                  );
                }}
              />
              <span className="min-w-0">
                {title(c)} <span className="t-mono-s">{c.claim}</span>
              </span>
            </label>
          ))}
          {!choices.length && (
            <p className="t-label">{t('没有匹配的要求', 'No matching requirements')}</p>
          )}
        </div>
      </fieldset>
      {error && (
        <p role="alert">
          {t(
            '请填写要求和变更，并至少关联一项要求。',
            'Enter a request, changes and at least one requirement.',
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-x-2 gap-y-1.5">
        <button className={SWITCH} data-pressed="" type="submit">
          {t('生成任务报告', 'Apply task')}
        </button>
        <button className={SWITCH} type="button" onClick={cancel}>
          {t('取消', 'Cancel')}
        </button>
      </div>
    </form>
  );
}
