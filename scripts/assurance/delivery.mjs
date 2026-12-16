// Package an existing run and a reader's task description without changing
// its results. Authentication and replay remain the responsibility of AEL.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const limit = 16 << 20;
const help =
  'node scripts/assurance/delivery.mjs --run <directory> --request <text> --changes <text> --claim <id> [--claim <id> ...]';

function text(value, field) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 8000)
    throw new Error(`Expected 1 to 8000 characters for ${field}`);
  return value.trim();
}

function pack(values) {
  if (!values.run || !values.claim?.length || values.claim.length > 1000) throw new Error(help);
  const request = text(values.request, '--request');
  const changes = text(values.changes, '--changes');
  const claims = values.claim.map((v) => text(v, '--claim'));
  if (new Set(claims).size !== claims.length) throw new Error('Duplicate task requirement');
  const path = join(values.run, 'report.json');
  const file = statSync(path);
  if (!file.isFile() || file.size > limit) throw new Error('Expected a report file up to 16 MiB');
  const report = JSON.parse(readFileSync(path, 'utf8'));
  const run = report?.assurance;
  if (
    report?.status !== 'evaluated' ||
    !Array.isArray(report.diagnostics) ||
    !Array.isArray(run?.claims) ||
    typeof run.passed !== 'boolean' ||
    !Array.isArray(run.observations) ||
    !run.coverage
  )
    throw new Error('Expected an evaluated report with assurance data');
  const revision = text(run.revision, 'revision');
  if (run.revision !== revision) throw new Error('Unexpected revision');
  const keys = new Set(run.claims.map((c) => c.claim));
  if (keys.size !== run.claims.length || !claims.every((id) => keys.has(id)))
    throw new Error('Unknown or ambiguous requirement');
  const task = { revision, request, changes, claims };
  const result = `${JSON.stringify({ format: 'ael-delivery/1', task, report })}\n`;
  if (Buffer.byteLength(result) > limit) throw new Error('Task file exceeds 16 MiB');
  return result;
}

try {
  const { values } = parseArgs({
    options: {
      run: { type: 'string' },
      request: { type: 'string' },
      changes: { type: 'string' },
      claim: { type: 'string', multiple: true },
      help: { type: 'boolean' },
    },
  });
  if (values.help) console.log(help);
  else process.stdout.write(pack(values));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
