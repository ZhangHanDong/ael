import { z } from 'zod';
import { EvidencePoint } from '../ael/schema.generated.ts';

// A public build can carry aggregates only. In particular no check identifiers,
// arguments, log paths, user-provided text or approval assertions cross over.
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.int().nonnegative();
const point = z.strictObject({
  ...EvidencePoint.shape,
  revision: digest,
  workspace: digest,
  plan: digest,
  toolchain: digest,
  commit: z.string().regex(/^[a-f0-9]{40}$/),
  dirty: z.literal(false),
  collected_at: z.int().positive().max(253402300799),
  platform: z.enum(['x86_64-linux', 'aarch64-linux', 'aarch64-macos', 'x86_64-macos']),
  passed: z.literal(true),
  require_complete: z.literal(true),
  independent_approval: z.null(),
  declared_gaps: count,
});

export const PublishedDelivery = z
  .strictObject({
    version: z.literal(1),
    run: z.string().regex(/^[1-9]\d{0,19}$/),
    attempt: z.int().positive(),
    origin: point,
    baseline: z.strictObject({
      commit: z.literal('cedf818e3cd69dcd26fe5e38798d0b168eed792e'),
      claims: z.literal(97),
      scopes: z.literal(129),
      declared_gaps: z.literal(29),
    }),
    added_claims: count,
    removed_claims: count,
    added_scopes: count,
    removed_scopes: count,
    executions: count,
    shared: count,
    reused: count,
  })
  .refine((s) => {
    const c = s.origin.coverage;
    return (
      Object.values(c).every(Number.isSafeInteger) &&
      c.scopes > 0 &&
      c.supported_scopes === c.scopes &&
      c.evaluated_scopes === c.scopes &&
      !c.stale_records &&
      !c.refuted_scopes &&
      !c.conflicting_scopes &&
      !c.undeclared_claims &&
      !c.critical_gaps &&
      s.removed_claims <= s.baseline.claims &&
      s.removed_scopes <= s.baseline.scopes &&
      s.baseline.claims - s.removed_claims + s.added_claims === c.claims &&
      s.baseline.scopes - s.removed_scopes + s.added_scopes === c.scopes &&
      s.executions + s.reused > 0 &&
      s.executions + s.reused + s.shared >= c.scopes
    );
  }, 'Incomplete or inconsistent CI coverage');

export function publishedDelivery(raw: string | undefined, commit: string | undefined) {
  if (!raw || !commit || raw.length > 16384) return null;
  try {
    const summary = PublishedDelivery.parse(JSON.parse(raw));
    return summary.origin.commit === commit ? summary : null;
  } catch {
    return null;
  }
}
