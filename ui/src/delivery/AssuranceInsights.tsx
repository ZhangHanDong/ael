import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useId, useRef, useState } from 'react';
import { snapshotRoot, staticDemo } from '../ael/api';
import type { AssuranceReport } from '../ael/schema';
import { carried, shellSearch } from '../ael/search';
import { Path } from '../atoms';
import { SWITCH } from '../chrome/controls';
import { evidenceQuality, type IntentLinks, readIntents } from '../review/intent';
import { Lane, MeterBar } from '../review/parts';

const views = ['Intent coverage', 'Verification quality', 'Independent approval'] as const;
type View = (typeof views)[number];
interface Inspection {
  view: View | null;
  links: IntentLinks | null;
  invalid: boolean;
  query: string;
  expanded: string[];
  fileId: number;
}

function IntentRows({
  ws,
  links,
  state: { query, expanded },
  update,
}: {
  ws: string;
  links: IntentLinks;
  state: Inspection;
  update: (patch: Partial<Inspection>) => void;
}) {
  const term = query.trim().toLowerCase();
  const rows = links.commitments.filter(
    (c) => !term || JSON.stringify(c).toLowerCase().includes(term),
  );
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="t-label">
          <strong className="tabular-nums">
            {links.linked} / {links.critical}
          </strong>{' '}
          critical obligations linked
        </span>
        {links.critical > 0 && <MeterBar fraction={links.linked / links.critical} />}
      </div>
      {links.gaps.length > 0 && (
        <Lane label="Unlinked">
          {links.gaps.map((row) => (
            <div key={JSON.stringify(row)} className="t-mono">
              <Path soft path={row.claim} /> / {row.obligation} / {row.scope}
            </div>
          ))}
        </Lane>
      )}
      <input
        className="t-body min-w-0 border border-resting bg-raised px-2 py-1"
        aria-label="Filter commitments"
        placeholder="Filter commitments"
        defaultValue={query}
        onChange={(e) => update({ query: e.currentTarget.value })}
      />
      <div>
        {rows.length === 0 && <span className="t-note">No matching commitments</span>}
        {rows.map((c) => {
          const subject = c.expectations[0];
          if (!subject) return null;
          const open = expanded.includes(c.id);
          return (
            <details className="min-w-0 border-t border-resting py-2" key={c.id} open={open}>
              <summary
                className="t-label cursor-pointer"
                onClickCapture={(event) => {
                  event.preventDefault();
                  update({
                    expanded: open ? expanded.filter((id) => id !== c.id) : [...expanded, c.id],
                  });
                }}
              >
                <span className="t-mono">{c.id}</span> {subject.property}
              </summary>
              <div className="flex flex-col gap-2 pt-3">
                <Lane label="Source">
                  <Path soft path={c.source.reference} className="t-mono" />
                  <span className="t-body">{c.source.excerpt}</span>
                </Lane>
                <Lane label="Revision">
                  <span className="t-mono">{c.source.revision}</span>
                </Lane>
                <Lane label="Must reject">
                  <span className="t-body">{c.forbidden_outcome}</span>
                </Lane>
                {c.assumptions.length > 0 && (
                  <Lane label="Assumes">{c.assumptions.join(', ')}</Lane>
                )}
                {c.expectations.map((e) => (
                  <div key={e.id} className="flex flex-col gap-1.5 border-l border-resting pl-3">
                    <Link
                      to="/w/$ws/e/$key"
                      params={{ ws, key: e.claim }}
                      search={(prev) => carried(shellSearch.parse(prev))}
                      className="t-mono underline decoration-accent underline-offset-2"
                    >
                      <Path soft path={e.claim} />
                    </Link>
                    <span className="t-label">
                      {e.obligation} / {e.scope}
                    </span>
                    {e.property !== subject.property && (
                      <span className="t-body">{e.property}</span>
                    )}
                    <Path soft path={e.verifier} className="t-mono" />
                    {e.test && <span className="t-mono text-secondary">{e.test}</span>}
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}

export function AssuranceInsights({
  ws,
  current,
  report,
  standalone,
}: {
  ws: string;
  current: AssuranceReport;
  report: AssuranceReport;
  standalone: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const client = useQueryClient();
  // Like the matrix, persist a local import only across responsive remounts of this revision.
  const key = ['local-intent-links', ws, current.revision, standalone];
  const initial: Inspection = {
    view: null,
    links: null,
    invalid: false,
    query: '',
    expanded: [],
    fileId: 0,
  };
  const { data: state = initial } = useQuery<Inspection>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: 0,
  });
  const update = (patch: Partial<Inspection>) =>
    client.setQueryData<Inspection>(key, (old = initial) => ({ ...old, ...patch }));
  const replaceRegister = (links: IntentLinks | null, invalid = false) =>
    update({ links, invalid, query: '', expanded: [], fileId: state.fileId + 1 });
  const [reading, setReading] = useState(false);
  const isDemo = staticDemo && ws === 'self' && import.meta.env.VITE_STATIC_DOCS === '1';
  const demo = useQuery({
    queryKey: ['published-intents', ws, current.revision],
    enabled: isDemo && state.view === 'Intent coverage' && !state.links && !state.invalid,
    retry: false,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const response = await fetch(`${snapshotRoot}w/self/intents.json`, { signal });
      if (!response.ok) throw new Error('Intent register unavailable');
      return readIntents(await response.json(), current);
    },
  });
  async function load(file: File) {
    setReading(true);
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error('Intent register too large');
      const links = readIntents(JSON.parse(await file.text()), current);
      replaceRegister(links);
    } catch {
      replaceRegister(null, true);
    } finally {
      setReading(false);
    }
  }
  const links = state.invalid ? null : (state.links ?? demo.data);
  const stats = evidenceQuality(report);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <fieldset className="flex min-w-0 flex-wrap gap-x-2 gap-y-1.5" aria-label="Assurance details">
        {views.map((label) => (
          <button
            type="button"
            key={label}
            className={SWITCH}
            aria-expanded={state.view === label}
            aria-controls={id}
            data-pressed={state.view === label ? '' : undefined}
            onClick={() => update({ view: state.view === label ? null : label })}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <div id={id} hidden={!state.view}>
        {state.view && (
          <section
            className="flex min-w-0 flex-col gap-3 border border-resting bg-panel p-3 [overflow-wrap:anywhere]"
            aria-label={state.view}
          >
            {state.view === 'Intent coverage' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <span className="t-label">
                    {state.links
                      ? 'Local register'
                      : links
                        ? 'Published register'
                        : demo.isFetching
                          ? 'Loading…'
                          : 'No register'}
                  </span>
                  <input
                    type="file"
                    hidden
                    accept=".json,application/json"
                    ref={input}
                    aria-label="Intent register"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void load(file);
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(state.links || state.invalid) && (
                      <button
                        type="button"
                        className={SWITCH}
                        disabled={reading}
                        onClick={() => replaceRegister(null)}
                      >
                        Clear local file
                      </button>
                    )}
                    <button
                      className={SWITCH}
                      type="button"
                      disabled={reading}
                      onClick={() => input.current?.click()}
                    >
                      Open intents
                    </button>
                  </div>
                </div>
                {state.invalid && (
                  <span role="alert" className="t-label">
                    Invalid register or different declarations
                  </span>
                )}
                {isDemo && !state.links && !state.invalid && demo.isError && (
                  <span role="alert" className="t-label">
                    Published register unavailable
                  </span>
                )}
                {links && (
                  <>
                    <span className="t-caps text-secondary">
                      Declaration links · approval unverified
                    </span>
                    <IntentRows
                      key={state.fileId}
                      links={links}
                      ws={ws}
                      state={state}
                      update={update}
                    />
                  </>
                )}
              </>
            )}
            {state.view === 'Verification quality' && (
              <>
                <Lane label="Checks">{stats.missing} missing evidence</Lane>
                <Lane label="Records">
                  {stats.current} current · {report.coverage.stale_records} stale
                </Lane>
                <Lane label="Artifacts">{stats.artifacts} distinct references</Lane>
                <Lane label="Challenges">
                  {stats.challenged} claims with challenged assumptions
                </Lane>
                <Lane label="Mutations">
                  {stats.requiredMutations} required · {stats.killed} killed · {stats.survived}{' '}
                  survived · {stats.inconclusive} inconclusive
                </Lane>
                {stats.mutationGaps > 0 && (
                  <Lane label="Fault detection">{stats.mutationGaps} checks unresolved</Lane>
                )}
                <Lane label="Findings">
                  {report.coverage.refuted_scopes} refuted scopes ·{' '}
                  {report.coverage.conflicting_scopes} conflicting scopes
                </Lane>
              </>
            )}
            {state.view === 'Independent approval' && (
              <>
                <Lane label="Policy">{stats.requiredReviews} checks require separate review</Lane>
                {stats.reviewGaps > 0 && (
                  <Lane label="Review gaps">{stats.reviewGaps} checks unresolved</Lane>
                )}
                <Lane label="Reported">
                  {stats.separate} distinct reviewer records · {stats.selfReviewed} self-reviews ·{' '}
                  {stats.unreviewed} without reviewer
                </Lane>
                {stats.reviewers.length > 0 && (
                  <Lane label="Reviewer IDs">
                    <span className="t-mono">{stats.reviewers.join(', ')}</span>
                  </Lane>
                )}
                <Lane label="Signatures">Not verified in browser</Lane>
                <Lane label="Delivery">
                  <strong>Approval not established</strong>
                </Lane>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
