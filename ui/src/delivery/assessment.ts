import type { AssuranceReport, ClaimAssessment } from '../ael/schema';
import { criticalGap, filterClaims } from '../review/assurance';
import type { TaskNote } from '../review/inspection';
import { evidenceQuality } from '../review/intent';

const supported = 'verified_within_scope';

function counts(claims: ClaimAssessment[]) {
  const scopes = claims.flatMap((c) => c.obligations.flatMap((o) => o.scopes));
  return {
    scopes: scopes.length,
    supported: scopes.filter((s) => s.status === supported).length,
    unplanned: claims.filter((c) => !c.obligations.length).length,
    complete: claims.length > 0 && claims.every((c) => c.status === supported),
  };
}

export type Outcome =
  | 'plan'
  | 'structural'
  | 'empty'
  | 'expired'
  | 'conflict'
  | 'refuted'
  | 'incomplete'
  | 'rejected'
  | 'complete';

// Reading a file cannot authenticate it. "Complete" here is only a statement about
// support in this saved run. A task selection must never hide a whole-project blocker.
export function assess(report: AssuranceReport, loaded: boolean, task?: TaskNote, errors = 0) {
  const { coverage: c, claims } = report;
  const quality = evidenceQuality(report);
  const all = counts(claims);
  const selected = new Set(task?.claims);
  const taskClaims = claims.filter((c) => selected.has(c.claim));
  const outcome = (): Outcome => {
    if (!loaded) return 'plan';
    if (c.conflicting_scopes) return 'conflict';
    if (c.refuted_scopes) return 'refuted';
    if (errors) return 'structural';
    if (!quality.current) return c.stale_records ? 'expired' : 'empty';
    if (!all.complete || c.critical_gaps || c.undeclared_claims || all.supported !== all.scopes)
      return 'incomplete';
    return report.passed ? 'complete' : 'rejected';
  };
  return {
    outcome: outcome(),
    errors,
    quality,
    project: all,
    task: task ? counts(taskClaims) : undefined,
    taskClaims,
  };
}

export const filters = ['task', 'attention', 'supported', 'all'] as const;
export type Filter = (typeof filters)[number];

function priority(claim: ClaimAssessment): number {
  if (claim.status === 'conflicting_evidence') return 0;
  if (claim.status === 'refuted') return 1;
  if (criticalGap(claim)) return 2;
  if (claim.status === supported) return 5;
  return claim.obligations.length ? 3 : 4;
}

export function visibleClaims(
  report: AssuranceReport,
  task: TaskNote | undefined,
  filter: Filter,
  query: string,
  title: (claim: ClaimAssessment) => string,
) {
  const selection = new Set(task?.claims);
  const term = query.trim().toLowerCase();
  const matches = new Set(filterClaims(report, 'All', term));
  return report.claims
    .filter((c) => {
      if (filter === 'task' && !selection.has(c.claim)) return false;
      if (filter === 'attention' && c.status === supported && !c.declared_gaps?.length)
        return false;
      if (filter === 'supported' && c.status !== supported) return false;
      return matches.has(c) || title(c).toLowerCase().includes(term);
    })
    .sort((a, b) => priority(a) - priority(b));
}
