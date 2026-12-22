import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { checkQuery, deliveryQuery, staticDemo } from '../ael/api';
import type { AssuranceReport, DeliverySnapshot, SavedDelivery } from '../ael/schema';
import { validateReport } from './assurance';

type State =
  | 'none'
  | 'collecting'
  | 'failed'
  | 'unavailable'
  | 'changed'
  | 'unknown'
  | 'blocked'
  | 'matching';

export interface LocalRun {
  state: State;
  latest?: SavedDelivery;
  generation?: number;
}

// Never combine two observations made on different worktree generations.
// Even an input match is a result from the recorded toolchain.
export function localRun(
  data: DeliverySnapshot | null | undefined,
  current: AssuranceReport,
): LocalRun {
  if (!data) return { state: 'none' };
  const { latest, attempt, generation } = data;
  if (!latest) return { state: attempt === 'completed' ? 'unavailable' : attempt, generation };
  const { origin, report } = latest;
  if (
    latest.generation <= 0 ||
    generation < latest.generation ||
    (attempt === 'completed') !== (latest.generation === generation) ||
    attempt === 'none' ||
    attempt === 'unavailable' ||
    origin.independent_approval !== null ||
    origin.revision !== report.revision ||
    origin.passed !== report.passed ||
    origin.require_complete !== report.require_complete ||
    JSON.stringify(origin.coverage) !== JSON.stringify(report.coverage) ||
    origin.declared_gaps !==
      report.claims.reduce((n, c) => n + (c.declared_gaps?.length ?? 0), 0) ||
    (latest.comparison &&
      (latest.comparison.mode !== 'runs' ||
        latest.comparison.from.independent_approval !== null ||
        JSON.stringify(latest.comparison.to) !== JSON.stringify(origin)))
  )
    return { state: 'unavailable' };
  const state =
    attempt !== 'completed'
      ? attempt
      : data.inputs !== 'matching'
        ? data.inputs
        : data.current_workspace === current.revision && origin.workspace === current.revision
          ? 'matching'
          : 'changed';
  try {
    validateReport(report, state === 'matching' ? current : report);
  } catch {
    return { state: 'unavailable' };
  }
  return { state, latest, generation };
}

export function useCurrent(ws: string, current: AssuranceReport, standalone: boolean) {
  const client = useQueryClient();
  const local = !staticDemo && standalone;
  const { data, error, refetch, isFetching } = useQuery({ ...deliveryQuery(ws), enabled: local });
  const observed = local ? data?.current_workspace : null;
  const blocked = local && data?.inputs === 'blocked';
  useEffect(() => {
    if (blocked || (observed && observed !== current.revision)) {
      void client.invalidateQueries({ queryKey: checkQuery(ws, { assurance: true }).queryKey });
    }
  }, [ws, client, blocked, observed, current.revision]);
  const run: LocalRun = !local
    ? { state: 'none' }
    : error
      ? { state: 'unavailable' }
      : localRun(data, current);
  return {
    ...run,
    isFetching,
    refresh: async () => {
      await Promise.all([
        refetch(),
        client.invalidateQueries({ queryKey: checkQuery(ws, { assurance: true }).queryKey }),
      ]);
    },
  };
}
