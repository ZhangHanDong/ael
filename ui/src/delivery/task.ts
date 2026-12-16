import { z } from 'zod';
import type { AssuranceReport, CheckReport } from '../ael/schema';
import { readInspection, type TaskNote } from '../review/inspection';

const text = z.string().trim().min(1).max(8000);
const note = z.strictObject({
  request: text,
  changes: text,
  revision: text,
  claims: z.array(text).min(1).max(1000),
});
const bundle = z.strictObject({
  format: z.literal('ael-delivery/1'),
  task: note,
  report: z.unknown(),
});

export const fileLimit = 16 * 1024 * 1024;

export function taskFile(report: CheckReport, task: TaskNote) {
  if (report.status !== 'evaluated' || !report.assurance) throw new Error('Missing assurance');
  const value = { format: 'ael-delivery/1', task: checkTask(task, report.assurance), report };
  const blob = new Blob([JSON.stringify(value)], { type: 'application/json' });
  if (blob.size > fileLimit) throw new Error('File too large');
  return blob;
}

export function checkTask(value: unknown, report: AssuranceReport): TaskNote {
  const task = note.parse(value);
  const keys = new Set(report.claims.map((c) => c.claim));
  if (
    task.revision !== report.revision ||
    new Set(task.claims).size !== task.claims.length ||
    !task.claims.every((id) => keys.has(id))
  )
    throw new Error('Unmatched task scope');
  return task;
}

// Task notes are supplied context only. Keep the same full declaration, provenance,
// counts and verdict validation as the matrix for both supported file types.
export function readDelivery(input: unknown, current: AssuranceReport) {
  if (input && typeof input === 'object' && Object.hasOwn(input, 'format')) {
    const data = bundle.parse(input);
    const run = readInspection(data.report, current);
    return { ...run, task: checkTask(data.task, run.report) };
  }
  return { ...readInspection(input, current), task: undefined };
}
