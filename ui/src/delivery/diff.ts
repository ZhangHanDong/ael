import { type CheckIdentity, EvidenceDiff } from '../ael/schema';

const identity = (c: CheckIdentity) =>
  JSON.stringify([c.claim, c.obligation, c.scope, c.verifier, c.method]);

// A comparison is a read-only explanation. It cannot supply a report, grant
// trust to a file or rewrite the current inventory.
export function readComparison(value: unknown): EvidenceDiff {
  const diff = EvidenceDiff.parse(value);
  const { from, to, totals, checks } = diff;
  const keys = new Map(checks.map((c) => [identity(c.check), c]));
  const invalid = () => {
    throw new Error('Inconsistent evidence comparison');
  };
  if (
    keys.size !== checks.length ||
    to.coverage.scopes - from.coverage.scopes !== totals.added_scopes - totals.removed_scopes ||
    to.coverage.claims - from.coverage.claims !== totals.added_claims - totals.removed_claims ||
    (diff.mode === 'runs' &&
      (diff.graph || diff.audit_passed !== null || diff.intent_passed !== null)) ||
    (diff.mode === 'workspace' &&
      (diff.to.independent_approval !== null || diff.audit_passed === null))
  )
    invalid();
  let reused = 0,
    shared = 0,
    executions = 0,
    missing = 0,
    removed = 0,
    undeclared = 0;
  for (const row of checks) {
    const { execution, after, disposition } = row;
    if (!execution) {
      if (row.previously_selected) removed++;
      if (after) missing++;
      if (disposition !== (after ? 'missing_selection' : 'removed')) invalid();
      continue;
    }
    if (!after) undeclared++;
    if ((after === null) !== (disposition === 'undeclared_selection')) invalid();
    if (
      diff.mode === 'workspace'
        ? execution.executed_at_revision !== null
        : !execution.executed_at_revision
    )
      invalid();
    if (execution.reason === 'reusable') {
      if (execution.shared_with) invalid();
      reused++;
    } else if (execution.shared_with) {
      const first = keys.get(identity(execution.shared_with))?.execution;
      if (
        !first ||
        first.shared_with ||
        first.reason === 'reusable' ||
        first.executed_at_revision !== execution.executed_at_revision
      )
        invalid();
      shared++;
    } else executions++;
    if (
      (disposition === 'verified_within_scope') !== (after === 'verified_within_scope') ||
      (disposition === 'refuted') !== (after === 'refuted') ||
      (disposition === 'conflicting_evidence') !== (after === 'conflicting_evidence') ||
      (disposition === 'reusable' &&
        (execution.reason !== 'reusable' || diff.mode !== 'workspace')) ||
      (disposition === 'stale' &&
        (diff.mode !== 'workspace' ||
          !['inputs_changed', 'dependency_changed'].includes(execution.reason)))
    )
      invalid();
  }
  if (
    totals.reused !== reused ||
    totals.shared !== shared ||
    totals.executions !== executions ||
    totals.removed_selections !== removed ||
    totals.missing_selections !== missing ||
    totals.undeclared_selections !== undeclared
  )
    invalid();
  return diff;
}
