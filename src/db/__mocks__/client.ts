/**
 * Jest manual mock for src/db/client.ts
 * Provides an in-memory pool so tests run without a real Postgres connection.
 * Activated when a test calls: jest.mock('../src/db/client')
 */

type Row = Record<string, unknown>;
type AssignmentRow = { id: string; data: unknown; created_at: Date };
type SubmissionRow = { id: string; status: string; result: unknown; error: unknown };
type BatchRow = {
  id: string; total: unknown; completed_count: number; failed_count: number;
  callback_url: unknown; submission_ids: string[];
  submission_statuses: Record<string, string>; submission_results: Record<string, unknown>;
  created_at: Date;
};

const _assignments = new Map<string, AssignmentRow>();
const _submissions = new Map<string, SubmissionRow>();
const _batches     = new Map<string, BatchRow>();

function requestHash(result: unknown): unknown {
  return result !== null && typeof result === 'object' && 'requestHash' in result
    ? result.requestHash : undefined;
}

export function resetMockDb() {
  _assignments.clear();
  _submissions.clear();
  _batches.clear();
}

function parseJson(v: unknown): unknown {
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return v; } }
  return v;
}

export const pool = {
  query: jest.fn(async (sql: string, params?: unknown[]): Promise<{ rows: Row[] }> => {
    const p = params ?? [];
    const s = sql.trim().replace(/\s+/g, ' ');

    // ---- assignments ----
    if (/INSERT INTO assignments/i.test(s)) {
      const id = p[0] as string;
      const data = parseJson(p[1]);
      _assignments.set(id, { id, data, created_at: new Date() });
      return { rows: [{ id, data, created_at: new Date() }] };
    }
    if (/SELECT data FROM assignments WHERE id/i.test(s)) {
      const row = _assignments.get(p[0] as string);
      return { rows: row ? [{ data: row.data }] : [] };
    }
    if (/SELECT data FROM assignments/i.test(s)) {
      return { rows: Array.from(_assignments.values()).map((r) => ({ data: r.data })) };
    }

    // ---- submissions ----
    if (/INSERT INTO submissions/i.test(s)) {
      const id = p[0] as string;
      if (/completed/i.test(s)) {
        _submissions.set(id, { id, status: 'completed', result: parseJson(p[1]), error: null });
      } else if (/failed/i.test(s)) {
        _submissions.set(id, { id, status: 'failed', result: null, error: p[1] });
      } else {
        if (!_submissions.has(id)) {
          _submissions.set(id, { id, status: 'pending', result: parseJson(p[1]) ?? null, error: null });
        }
      }
      return { rows: [] };
    }
    if (/UPDATE submissions/i.test(s)) {
      const row = _submissions.get(p[0] as string);
      if (!row) return { rows: [] };
      if (/SET status = 'grading'/i.test(s) && row.status === 'pending' && requestHash(row.result) === p[1]) {
        row.status = 'grading'; return { rows: [{ id: row.id }] };
      }
      if (/SET status = 'completed'/i.test(s) && row.status === 'grading' && requestHash(row.result) === p[2]) {
        row.status = 'completed'; row.result = parseJson(p[1]); row.error = null; return { rows: [{ id: row.id }] };
      }
      if (/SET status = 'failed'/i.test(s) && row.status === 'grading' && requestHash(row.result) === p[1]) {
        row.status = 'failed'; row.error = 'Grading requires manual review';
      }
      if (/SET error =/i.test(s) && row.status === 'completed' && requestHash(row.result) === p[1]) row.error = p[2];
      return { rows: [] };
    }
    if (/SELECT .* FROM submissions WHERE id/i.test(s)) {
      const row = _submissions.get(p[0] as string);
      return { rows: row ? [row] : [] };
    }

    // ---- batches ----
    if (/INSERT INTO batches/i.test(s)) {
      const id = p[0] as string;
      if (!_batches.has(id)) {
        _batches.set(id, {
          id, total: p[1], completed_count: 0, failed_count: 0,
          callback_url: p[2] ?? null, submission_ids: [],
          submission_statuses: {}, submission_results: {}, created_at: new Date(),
        });
      }
      const entry = _batches.get(id);
      return { rows: entry ? [entry] : [] };
    }
    if (/UPDATE batches\s+SET submission_statuses.*submission_ids/i.test(s)) {
      const id = p[0] as string;
      const key = (p[1] as string).replace(/[{}]/g, '').trim();
      const entry = _batches.get(id);
      if (!entry) return { rows: [] };
      if (entry.submission_statuses[key]) return { rows: [] };
      entry.submission_statuses[key] = 'pending';
      if (!entry.submission_ids.includes(key)) entry.submission_ids.push(key);
      return { rows: [entry] };
    }
    if (/UPDATE batches\s+SET completed_count/i.test(s)) {
      const id = p[0] as string;
      const key = (p[1] as string).replace(/[{}]/g, '').trim();
      const entry = _batches.get(id);
      if (!entry) return { rows: [] };
      if (entry.submission_statuses[key] === 'completed') return { rows: [] };
      if (entry.submission_statuses[key] === 'failed') entry.failed_count = Math.max(0, entry.failed_count - 1);
      entry.completed_count += 1;
      entry.submission_statuses[key] = 'completed';
      entry.submission_results[key] = parseJson(p[2]);
      return { rows: [entry] };
    }
    if (/UPDATE batches\s+SET failed_count/i.test(s)) {
      const id = p[0] as string;
      const key = (p[1] as string).replace(/[{}]/g, '').trim();
      const entry = _batches.get(id);
      if (!entry) return { rows: [] };
      if (['completed', 'failed'].includes(entry.submission_statuses[key])) return { rows: [] };
      entry.failed_count += 1;
      entry.submission_statuses[key] = 'failed';
      entry.submission_results[key] = parseJson(p[2]);
      return { rows: [entry] };
    }
    if (/SELECT \* FROM batches WHERE id/i.test(s)) {
      const row = _batches.get(p[0] as string);
      return { rows: row ? [row] : [] };
    }

    // Migrations — no-op
    if (/CREATE TABLE IF NOT EXISTS/i.test(s)) {
      return { rows: [] };
    }

    return { rows: [] };
  }),
  on: jest.fn(),
};
