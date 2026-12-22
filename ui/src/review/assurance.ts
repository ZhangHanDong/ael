import {
  type AssuranceReport,
  type AssuranceStatus,
  CheckReport,
  type ClaimAssessment,
  type EvidenceGap,
  type EvidenceRecord,
  type VerificationAssessment,
} from '../ael/schema';

export const statusLabel: Record<AssuranceStatus, string> = {
  unverified: 'Unverified',
  inconclusive: 'Inconclusive',
  partially_verified: 'Partial',
  verified_within_scope: 'Verified within scope',
  refuted: 'Refuted',
  conflicting_evidence: 'Conflicting evidence',
};

export const filters = ['Critical gaps', 'All gaps', 'Supported', 'All'] as const;
export type Filter = (typeof filters)[number];

export function criticalGap(claim: ClaimAssessment): boolean {
  if (!claim.obligations.length) return claim.critical;
  return claim.obligations.some((o) => o.critical && o.status !== 'verified_within_scope');
}

export function filterClaims(report: AssuranceReport, filter: Filter, query: string) {
  const term = query.trim().toLowerCase();
  const includes = (text: string) => text.toLowerCase().includes(term);
  return report.claims.filter((claim) => {
    const supported = claim.status === 'verified_within_scope';
    if (filter === 'Supported' && !supported) return false;
    if (filter === 'All gaps' && supported && !claim.declared_gaps?.length) return false;
    if (filter === 'Critical gaps' && !criticalGap(claim)) return false;
    return (
      includes(claim.claim) ||
      includes(claim.statement) ||
      claim.declared_gaps?.some(includes) ||
      claim.obligations.some(
        (o) =>
          includes(o.property) ||
          includes(o.id) ||
          o.scopes.some(
            (s) =>
              includes(s.scope) || s.checks.some((c) => includes(c.verifier) || includes(c.method)),
          ),
      )
    );
  });
}

// Compare the declarations only. A file cannot replace the workspace's acceptance policy.
function declarations(report: AssuranceReport) {
  return JSON.stringify(
    report.claims.map((c) => [
      c.claim,
      c.statement,
      c.critical,
      c.assumptions,
      c.challenged_assumptions,
      c.declared_gaps ?? [],
      c.obligations.map((o) => [
        o.id,
        o.property,
        o.critical,
        o.scopes.map((s) => [
          s.scope,
          s.checks.map((v) => [
            v.verifier,
            v.method,
            v.argument,
            v.independent_review,
            v.mutations,
          ]),
        ]),
      ]),
    ]),
  );
}

// Match the Rust evaluator's consistency rules without running a verifier or
// granting trust to the producer of an imported file.
function checkVerdict(
  check: VerificationAssessment,
  current: EvidenceRecord[],
  challenged: boolean,
) {
  const supporting = current.filter((record) => record.result === 'supports');
  const refuted = current.some((record) => record.result === 'refutes');
  const reviewed = supporting.filter(
    (r) => !check.independent_review || (r.reviewer && r.reviewer !== r.producer),
  );
  const accepted = reviewed.some((record) =>
    check.mutations.every((name) => record.mutations?.[name] === 'killed'),
  );
  const mutations = current.flatMap((record) => Object.entries(record.mutations ?? {}));
  if (mutations.some(([name]) => !check.mutations.includes(name)))
    throw new Error('Unknown mutation');
  const gaps: EvidenceGap[] = [];
  if (!current.length) gaps.push('missing_evidence');
  if (supporting.length && !reviewed.length) gaps.push('independent_review_required');
  if (mutations.some(([, result]) => result === 'survived')) gaps.push('mutation_survived');
  else if (reviewed.length && !accepted) gaps.push('mutation_not_killed');
  if (challenged) gaps.push('challenged_assumption');
  if (gaps.length !== check.gaps.length || gaps.some((gap) => !check.gaps.includes(gap)))
    throw new Error('Invalid evidence gaps');
  const status = (): AssuranceStatus => {
    if (refuted) return supporting.length ? 'conflicting_evidence' : 'refuted';
    if (accepted && !gaps.length) return 'verified_within_scope';
    return current.length ? 'inconclusive' : 'unverified';
  };
  if (status() !== check.status) throw new Error('Invalid observation verdict');
}

function combined(rows: { status: AssuranceStatus }[]): AssuranceStatus {
  const statuses = new Set(rows.map((row) => row.status));
  if (statuses.has('conflicting_evidence')) return 'conflicting_evidence';
  if (statuses.has('refuted')) return 'refuted';
  if (statuses.has('partially_verified')) return 'partially_verified';
  if (statuses.has('verified_within_scope'))
    return statuses.size === 1 ? 'verified_within_scope' : 'partially_verified';
  return statuses.has('inconclusive') ? 'inconclusive' : 'unverified';
}

function identifier(value: string) {
  return value.length > 0 && value.trim() === value && !/\p{Cc}/u.test(value);
}

/** A local file is an unauthenticated snapshot. It never updates the live verdict. */
export function readSnapshot(value: unknown, current: AssuranceReport): AssuranceReport {
  const checked = CheckReport.parse(value);
  if (checked.status === 'evaluated' && Object.values(checked.phases).includes('blocked'))
    throw new Error('A required phase was blocked');
  const report = checked.status === 'evaluated' ? checked.assurance : undefined;
  if (!report || !identifier(report.revision)) throw new Error('Missing assurance data');
  return validateReport(report, current);
}

/** The local delivery API supplies a typed assessment without a CheckReport wrapper. */
export function validateReport(report: AssuranceReport, current: AssuranceReport): AssuranceReport {
  if (!identifier(report.revision)) throw new Error('Invalid revision');
  if (declarations(current) !== declarations(report)) throw new Error('Different assurance plan');
  const c = report.coverage;
  const obligations = report.claims.flatMap((claim) => claim.obligations);
  const scopes = obligations.flatMap((o) => o.scopes);
  const critical =
    report.claims.filter((claim) => claim.critical && claim.obligations.length === 0).length +
    obligations.filter((o) => o.critical && o.status !== 'verified_within_scope').length;
  if (
    c.claims !== report.claims.length ||
    c.obligations !== obligations.length ||
    c.scopes !== scopes.length ||
    c.undeclared_claims !== report.claims.filter((claim) => !claim.obligations.length).length ||
    c.critical_gaps !== critical ||
    c.supported_scopes !== scopes.filter((s) => s.status === 'verified_within_scope').length ||
    c.refuted_scopes !== scopes.filter((s) => s.status === 'refuted').length ||
    c.conflicting_scopes !== scopes.filter((s) => s.status === 'conflicting_evidence').length ||
    c.evaluated_scopes !== c.supported_scopes + c.refuted_scopes + c.conflicting_scopes ||
    c.stale_records !== report.observations.filter((o) => o.validity === 'stale').length
  )
    throw new Error('Invalid coverage');
  const seen = new Set<number>();
  for (const claim of report.claims) {
    if (claim.status !== combined(claim.obligations)) throw new Error('Invalid claim verdict');
    for (const obligation of claim.obligations) {
      if (obligation.status !== combined(obligation.scopes))
        throw new Error('Invalid obligation verdict');
      for (const scope of obligation.scopes) {
        if (scope.status !== combined(scope.checks)) throw new Error('Invalid scope verdict');
        for (const check of scope.checks) {
          const records: EvidenceRecord[] = [];
          for (const index of check.observations) {
            const observation = report.observations[index];
            const record = observation?.record;
            if (
              seen.has(index) ||
              !record ||
              record.claim !== claim.claim ||
              record.obligation !== obligation.id ||
              record.scope !== scope.scope ||
              record.verifier !== check.verifier ||
              record.method !== check.method
            ) {
              throw new Error('Mismatched evidence');
            }
            seen.add(index);
            if (observation.validity === 'current') records.push(record);
          }
          checkVerdict(check, records, claim.challenged_assumptions.length > 0);
        }
      }
    }
  }
  // A stale record may legitimately belong to a removed obligation.
  if (
    report.observations.some(
      ({ record, revision, validity }, i) =>
        !identifier(revision) ||
        !identifier(record.artifact) ||
        !identifier(record.producer) ||
        (record.reviewer != null && !identifier(record.reviewer)) ||
        (revision === report.revision) !== (validity === 'current') ||
        (validity === 'current' && !seen.has(i)),
    )
  )
    throw new Error('Invalid observation revision');
  // A collector may fail on an optional runner even when the basic gate passes.
  if (
    report.passed &&
    (!c.supported_scopes ||
      c.critical_gaps ||
      c.refuted_scopes ||
      c.conflicting_scopes ||
      (report.require_complete && (c.undeclared_claims || c.supported_scopes !== c.scopes)))
  )
    throw new Error('Pass inconsistent with evidence');
  return report;
}
