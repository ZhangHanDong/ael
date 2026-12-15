import { z } from 'zod';
import type { AssuranceReport } from '../ael/schema';

const text = z
  .string()
  .min(1)
  .refine((value) => value.trim() === value && !value.includes('\0'));
const expectation = z.strictObject({
  id: text,
  claim: text,
  obligation: text,
  property: text,
  scope: text,
  verifier: text,
  method: text,
  test: text.nullish(),
  critical: z.boolean().default(false),
  independent_review: z.boolean().default(false),
  mutations: z.array(text).default([]),
  distinct_from: z.array(text).default([]),
  extra: z.record(text, z.unknown()).default({}),
});
const register = z.strictObject({
  version: z.literal(1),
  commitments: z
    .array(
      z.strictObject({
        id: text,
        source: z.strictObject({
          reference: text,
          revision: text,
          excerpt: text,
          claim: text.optional(),
        }),
        forbidden_outcome: text,
        assumptions: z.array(text).default([]),
        expectations: z.array(expectation).min(1),
      }),
    )
    .min(1),
});

export type IntentLinks = ReturnType<typeof readIntents>;

// The browser can match declarations. The runner, asserted facts, source history
// and detached signatures stay with the CLI and the external reviewer.
export function readIntents(input: unknown, report: Pick<AssuranceReport, 'claims'>) {
  const { commitments } = register.parse(input);
  const ids = new Set<string>();
  const names = new Set<string>();
  const linkedChecks = new Set<string>();
  const claims = new Map(report.claims.map((c) => [c.claim, c]));
  for (const commitment of commitments) {
    if (ids.has(commitment.id)) throw new Error('Duplicate commitment');
    ids.add(commitment.id);
    if (commitment.source.claim) {
      const source = claims.get(commitment.source.claim);
      if (
        !source ||
        !commitment.expectations.some((e) => e.claim === source.claim) ||
        source.statement !== commitment.source.excerpt ||
        JSON.stringify(source.assumptions) !== JSON.stringify(commitment.assumptions)
      )
        throw new Error('Source declaration changed');
    }
    for (const e of commitment.expectations) {
      if (names.has(e.id)) throw new Error('Duplicate expectation');
      names.add(e.id);
      const o = claims.get(e.claim)?.obligations.find((o) => o.id === e.obligation);
      const scope = o?.scopes.find((s) => s.scope === e.scope);
      const check = scope?.checks.find((k) => k.method === e.method && k.verifier === e.verifier);
      if (
        !o ||
        !check ||
        o.property !== e.property ||
        (e.critical && !o.critical) ||
        (e.independent_review && !check.independent_review) ||
        e.mutations.some((m) => !check.mutations.includes(m))
      )
        throw new Error('Different declaration');
      if (
        e.critical &&
        (e.test || e.method === 'cargo_clippy') &&
        (!check.independent_review || e.independent_review) &&
        check.mutations.every((m) => e.mutations.includes(m))
      ) {
        linkedChecks.add(JSON.stringify([e.claim, e.obligation, e.scope, e.verifier, e.method]));
      }
    }
  }
  for (const row of commitments) {
    for (const e of row.expectations) {
      if (e.distinct_from.some((id) => id === e.id || !names.has(id)))
        throw new Error('Invalid test reference');
    }
  }
  let critical = 0;
  let linked = 0;
  const gaps: { claim: string; obligation: string; scope: string }[] = [];
  for (const c of report.claims) {
    for (const o of c.obligations) {
      if (!o.critical) continue;
      critical++;
      const missing = o.scopes.filter(
        (s) =>
          !s.checks.length ||
          s.checks.some(
            (k) =>
              !linkedChecks.has(JSON.stringify([c.claim, o.id, s.scope, k.verifier, k.method])),
          ),
      );
      if (o.scopes.length && !missing.length) linked++;
      for (const s of missing) gaps.push({ claim: c.claim, obligation: o.id, scope: s.scope });
    }
  }
  return { commitments, critical, linked, gaps };
}

export function evidenceQuality(report: Pick<AssuranceReport, 'claims' | 'observations'>) {
  const current = report.observations.filter((o) => o.validity === 'current').map((o) => o.record);
  const checks = report.claims.flatMap((c) =>
    c.obligations.flatMap((o) => o.scopes.flatMap((s) => s.checks)),
  );
  const mutations = current.flatMap((r) => Object.values(r.mutations ?? {}));
  return {
    current: current.length,
    artifacts: new Set(current.map((r) => r.artifact)).size,
    killed: mutations.filter((m) => m === 'killed').length,
    survived: mutations.filter((m) => m === 'survived').length,
    inconclusive: mutations.filter((m) => m === 'inconclusive').length,
    mutationGaps: checks.filter((k) =>
      k.gaps.some((gap) => gap === 'mutation_not_killed' || gap === 'mutation_survived'),
    ).length,
    requiredMutations: checks.reduce((n, k) => n + k.mutations.length, 0),
    requiredReviews: checks.filter((k) => k.independent_review).length,
    reviewGaps: checks.filter((k) => k.gaps.includes('independent_review_required')).length,
    reviewers: [...new Set(current.flatMap((r) => (r.reviewer ? [r.reviewer] : [])))].sort(),
    separate: current.filter((r) => r.reviewer && r.reviewer !== r.producer).length,
    selfReviewed: current.filter((r) => r.reviewer === r.producer).length,
    unreviewed: current.filter((r) => !r.reviewer).length,
    missing: checks.filter((k) => k.gaps.includes('missing_evidence')).length,
    challenged: report.claims.filter((c) => c.challenged_assumptions.length > 0).length,
  };
}
