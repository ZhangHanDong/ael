import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import type { AssuranceReport, ClaimAssessment, VerificationAssessment } from '../ael/schema';
import { carried, shellSearch } from '../ael/search';
import { CapsLabel, Path } from '../atoms';
import { SWITCH } from '../chrome/controls';
import { criticalGap, filterClaims, filters, statusLabel } from '../review/assurance';
import { type MatrixView, readInspection, useInspection } from '../review/inspection';
import { Lane, MeterBar } from '../review/parts';
import { atPerspective, findPerspective, useWorkbenchPerspectives } from '../Workbench';
import { AssuranceInsights } from './AssuranceInsights';

function Verification({
  check,
  report,
}: {
  check: VerificationAssessment;
  report: AssuranceReport;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-l border-resting pl-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
        <span className="t-mono">{check.method}</span>
        <span className="t-label">{statusLabel[check.status]}</span>
        {check.independent_review && <span className="t-caps">Independent review</span>}
      </div>
      <Path soft path={check.verifier} className="t-mono" />
      <p className="t-body">{check.argument}</p>
      {check.mutations.length > 0 && (
        <Lane label="Mutations">
          <span className="t-mono">{check.mutations.join(', ')}</span>
        </Lane>
      )}
      {check.gaps.length > 0 && (
        <Lane label="Gaps">
          <span className="t-label">
            {check.gaps.map((g) => g.replaceAll('_', ' ')).join(', ')}
          </span>
        </Lane>
      )}
      {check.observations.map((index) => {
        const observation = report.observations[index];
        if (!observation) return null;
        const { record, validity, revision } = observation;
        return (
          <div key={index} className="flex flex-col gap-1 bg-panel p-2">
            <div className="t-label flex flex-wrap gap-x-3 gap-y-1.5">
              <strong>{record.result}</strong>
              <span>{validity === 'stale' ? 'Stale' : 'Current at evaluation'}</span>
              <span className="t-mono" title={revision}>
                {revision.slice(0, 12)}
              </span>
            </div>
            <Lane label="Producer">{record.producer}</Lane>
            {record.reviewer && <Lane label="Reviewer">{record.reviewer}</Lane>}
            <Lane label="Artifact">
              <Path soft className="t-mono" path={record.artifact} />
            </Lane>
            {Object.entries(record.mutations ?? {}).map(([name, result]) => (
              <Lane key={name} label={result}>
                <span className="t-mono">{name}</span>
              </Lane>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Claim({
  ws,
  claim,
  report,
  open,
  onOpenChange,
}: {
  ws: string;
  claim: ClaimAssessment;
  report: AssuranceReport;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <details
      className="min-w-0 border-t border-resting py-2"
      open={open}
      onToggle={(e) => {
        if (open !== e.currentTarget.open) onOpenChange(e.currentTarget.open);
      }}
    >
      <summary
        className="t-label cursor-pointer"
        onClickCapture={(event) => {
          // A responsive layout swap can unmount the pane before the browser
          // delivers its queued toggle event. Save the choice on activation.
          event.preventDefault();
          onOpenChange(!open);
        }}
      >
        <span className="t-mono">
          <Path soft path={claim.claim} />
        </span>{' '}
        <span className="t-label text-secondary">
          {criticalGap(claim) && <strong className="text-ink">Critical gap </strong>}
          {claim.obligations.length ? statusLabel[claim.status] : 'No obligations'}
        </span>
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <Link
          to="/w/$ws/e/$key"
          params={{ ws, key: claim.claim }}
          search={(prev) => carried(shellSearch.parse(prev))}
          className="t-body underline decoration-accent underline-offset-2"
        >
          {claim.statement}
        </Link>
        {claim.declared_gaps?.map((gap) => (
          <Lane key={gap} label="Unverified">
            {gap}
          </Lane>
        ))}
        {claim.assumptions.length > 0 && (
          <Lane label="Assumptions">{claim.assumptions.join(', ')}</Lane>
        )}
        {claim.challenged_assumptions.length > 0 && (
          <Lane label="Challenged">{claim.challenged_assumptions.join(', ')}</Lane>
        )}
        {claim.obligations.map((obligation) => (
          <div className="flex min-w-0 flex-col gap-2" key={obligation.id}>
            <Lane label={obligation.critical ? 'Critical' : 'Obligation'}>
              <span className="t-mono">{obligation.id}</span>
              <span className="t-body">{obligation.property}</span>
            </Lane>
            {obligation.scopes.map((scope) => (
              <Lane key={scope.scope} label="Scope">
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                  <span className="t-mono">{scope.scope}</span>
                  <span className="t-label">{statusLabel[scope.status]}</span>
                </div>
                {scope.checks.length === 0 && <span className="t-note">No verifier</span>}
                {scope.checks.map((check) => (
                  <Verification
                    key={JSON.stringify([check.method, check.verifier])}
                    check={check}
                    report={report}
                  />
                ))}
              </Lane>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}

function Matrix({
  ws,
  report,
  view: { filter, query, open, expanded },
  update,
}: {
  ws: string;
  report: AssuranceReport;
  view: MatrixView;
  update: (next: Partial<MatrixView>) => void;
}) {
  const claims = filterClaims(report, filter, query);
  return (
    <details
      className="min-w-0"
      open={open}
      onToggle={(e) => {
        if (open !== e.currentTarget.open) update({ open: e.currentTarget.open });
      }}
    >
      <summary
        className="t-label cursor-pointer"
        onClickCapture={(event) => {
          event.preventDefault();
          update({ open: !open });
        }}
      >
        Claim matrix
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <div className="flex flex-wrap gap-x-2 gap-y-1.5">
          {filters.map((name) => (
            <button
              className={SWITCH}
              type="button"
              key={name}
              onClick={() => update({ filter: name })}
              data-pressed={name === filter ? '' : undefined}
              aria-pressed={name === filter}
            >
              {name}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Filter claims"
          placeholder="Filter claims"
          // The cache restores a remounted input. Let the DOM own keystrokes while
          // the query client batches notifications so fast typing cannot lose text.
          defaultValue={query}
          onChange={(e) => update({ query: e.target.value })}
          className="t-body min-w-0 border border-resting bg-raised px-2 py-1"
        />
        <div>
          {claims.length === 0 && <p className="t-note">No matching claims</p>}
          {claims.map((claim) => (
            <Claim
              key={claim.claim}
              ws={ws}
              claim={claim}
              report={report}
              open={expanded.includes(claim.claim)}
              onOpenChange={(show) =>
                update({
                  expanded: show
                    ? [...expanded, claim.claim]
                    : expanded.filter((id) => id !== claim.claim),
                })
              }
            />
          ))}
        </div>
      </div>
    </details>
  );
}

export function AssurancePanel({
  ws,
  current,
  standalone = false,
}: {
  ws: string;
  current: AssuranceReport;
  standalone?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const {
    snapshot,
    view,
    example,
    report,
    errors,
    setSnapshot,
    update,
    beginRead,
    automatic,
    local,
  } = useInspection(ws, current, standalone);
  const delivery = findPerspective(useWorkbenchPerspectives(), 'delivery');
  const [error, setError] = useState(false);
  const [reading, setReading] = useState(false);
  const c = report.coverage;
  async function load(file: File) {
    const signal = beginRead();
    setReading(true);
    setError(false);
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error('File too large');
      const text = await file.text();
      if (signal.aborted) return;
      const data = readInspection(JSON.parse(text), current);
      setSnapshot(data.report, { errors: data.errors, source: data.source });
    } catch {
      if (signal.aborted) return;
      setSnapshot(null);
      setError(true);
    } finally {
      if (!signal.aborted) setReading(false);
    }
  }
  return (
    <section
      aria-label="Evidence × Coverage"
      className="flex min-w-0 flex-col gap-3 border-y border-resting py-4 [overflow-wrap:anywhere]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        {standalone ? (
          <span className="t-label tabular-nums">
            {c.claims} {c.claims === 1 ? 'claim' : 'claims'} &nbsp; / &nbsp;
            {report.observations.length}{' '}
            {report.observations.length === 1 ? 'observation' : 'observations'}
          </span>
        ) : (
          <CapsLabel>Evidence × Coverage</CapsLabel>
        )}
        {standalone && delivery && (
          <Link
            to="/w/$ws"
            params={{ ws }}
            search={(prev) => atPerspective(shellSearch.parse(prev), delivery)}
            className="t-label ml-auto underline decoration-accent underline-offset-2"
          >
            {delivery.label}
          </Link>
        )}
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label="Assurance report"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void load(file);
          }}
        />
        {snapshot ? (
          <button type="button" className={SWITCH} onClick={() => setSnapshot(null)}>
            Close snapshot
          </button>
        ) : (
          <button
            type="button"
            className={SWITCH}
            disabled={reading}
            onClick={() => input.current?.click()}
          >
            Open snapshot
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="t-label">
          Invalid report or different assurance plan
        </p>
      )}
      <div className="t-label flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
        <strong>
          {automatic
            ? 'Last local run · recorded toolchain'
            : example
              ? 'Archived example'
              : snapshot
                ? 'Imported snapshot'
                : report.revision === 'spec-only'
                  ? 'Spec only'
                  : 'Declared plan'}
        </strong>
        <span title={report.revision} className="t-mono">
          {report.revision.slice(0, 12)}
        </span>
        {(automatic || snapshot) && (
          <span>{report.passed ? 'Reported pass' : 'Reported failure'}</span>
        )}
        {!!errors && <strong>Structural errors · {errors}</strong>}
      </div>
      {!snapshot && !automatic && local.state !== 'none' && (
        <strong className="t-label">Local evidence pending review · {local.state}</strong>
      )}
      {standalone && !automatic && (
        <p className="t-body text-secondary">
          {snapshot ? (
            <>
              This file describes a saved run. Use <code>ael assurance verify</code> to check the
              evidence against your checkout.
            </>
          ) : c.scopes === 0 ? (
            <>
              This model names claims without declaring verification scopes. Open a claim to read
              its statement.
            </>
          ) : (
            <>
              The plan lists what to verify. Open a local <code>report.json</code> to see which
              scopes the observations support. The file stays in your browser.
            </>
          )}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <div className="t-label flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          {c.scopes ? (
            <span>
              <strong className="t-strong tabular-nums">
                {c.supported_scopes} / {c.scopes}
              </strong>{' '}
              supported scopes
            </span>
          ) : (
            <span>No declared scopes</span>
          )}
          {c.critical_gaps > 0 && <strong>{c.critical_gaps} critical gaps</strong>}
          {c.undeclared_claims > 0 && <span>{c.undeclared_claims} unplanned claims</span>}
          {c.refuted_scopes > 0 && <strong>{c.refuted_scopes} refuted</strong>}
          {c.conflicting_scopes > 0 && <strong>{c.conflicting_scopes} conflicting</strong>}
          {c.stale_records > 0 && <span>{c.stale_records} stale records</span>}
        </div>
        {c.scopes > 0 && <MeterBar fraction={c.supported_scopes / c.scopes} />}
      </div>
      <AssuranceInsights ws={ws} current={current} report={report} standalone={standalone} />
      <Matrix
        ws={ws}
        key={JSON.stringify([report.revision, Boolean(snapshot), automatic?.generation])}
        report={report}
        view={view}
        update={update}
      />
    </section>
  );
}
