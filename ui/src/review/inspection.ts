import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { AssuranceReport, CheckReport } from '../ael/schema';
import { type Filter, readSnapshot } from './assurance';
import { useCurrent } from './current';

export interface TaskNote {
  request: string;
  changes: string;
  claims: string[];
  revision: string;
}

export type Example =
  | 'ael'
  | 'tokio'
  | 'tokio-before'
  | 'relax'
  | 'relax-before'
  | 'relax-lab'
  | 'relax-lab-before';

interface MatrixView {
  filter: Filter;
  query: string;
  open: boolean;
  expanded: string[];
}

function initialView(report: AssuranceReport, standalone: boolean): MatrixView {
  return {
    filter: report.coverage.critical_gaps > 0 ? 'Critical gaps' : 'All',
    query: '',
    open: standalone,
    expanded: [],
  };
}

interface Inspection {
  snapshot: AssuranceReport | null;
  view: MatrixView;
  source?: CheckReport;
  errors?: number;
  example?: Example;
  task?: TaskNote;
}

// readSnapshot validates the entire CheckReport. Retain structural errors outside
// its assurance section, including when a reader arrives via the matrix.
export function readInspection(input: unknown, current: AssuranceReport) {
  const report = readSnapshot(input, current);
  const source = input as CheckReport;
  const errors = source.diagnostics.filter((d) => d.severity === 'error').length;
  return { report, errors, source };
}

// Both reading levels share the same file, but only for this workspace and revision.
// Health check has its own comparison context. Never persist the file in the URL or storage.
export function useInspection(ws: string, current: AssuranceReport, standalone: boolean) {
  const client = useQueryClient();
  const local = useCurrent(ws, current, standalone);
  const pending = useRef<AbortController | null>(null);
  // Both readers are keyed by workspace and revision.
  useEffect(() => () => pending.current?.abort(), []);
  const beginRead = () => {
    pending.current?.abort();
    pending.current = new AbortController();
    return pending.current.signal;
  };
  const queryKey = ['local-assurance-snapshot', ws, current.revision, standalone];
  const run = local.state === 'matching' ? local.latest : undefined;
  const initial = (): Inspection => ({ snapshot: null, view: initialView(current, standalone) });
  const { data: inspection = initial() } = useQuery<Inspection>({
    queryKey,
    queryFn: skipToken,
    gcTime: 0,
  });
  const setSnapshot = (
    value: AssuranceReport | null,
    context?: Pick<Inspection, 'task' | 'example' | 'errors' | 'source'>,
  ) =>
    client.setQueryData<Inspection>(queryKey, {
      ...context,
      snapshot: value,
      view: initialView(value ?? current, standalone),
    });
  // A local file always takes precedence. Keep its view and provenance separate
  // from automatically refreshed results, even when the run hashes coincide.
  const automatic = inspection.snapshot === null ? run : undefined;
  const localViewKey = [
    'managed-assurance-view',
    ws,
    current.revision,
    automatic?.generation,
    automatic?.origin.revision,
  ];
  const { data: localView } = useQuery<MatrixView>({
    queryKey: localViewKey,
    queryFn: skipToken,
    gcTime: 0,
  });
  const view = automatic
    ? (localView ?? initialView(automatic.report, standalone))
    : inspection.view;
  const update = (next: Partial<MatrixView>) => {
    if (automatic)
      return client.setQueryData<MatrixView>(localViewKey, (old = view) => ({ ...old, ...next }));
    return client.setQueryData<Inspection>(queryKey, (old = initial()) => ({
      ...old,
      view: { ...old.view, ...next },
    }));
  };
  return {
    ...inspection,
    view,
    local,
    automatic,
    report: inspection.snapshot ?? automatic?.report ?? current,
    setSnapshot,
    update,
    beginRead,
  };
}

export type { MatrixView };
