import { pool } from '../db/client.js';
import { GradingRequestError } from '../grader/task.js';

type Status = 'pending' | 'completed' | 'failed';

interface BatchRow {
  id: string;
  total: number;
  completed_count: number;
  failed_count: number;
  callback_url: string | null;
  submission_statuses: Record<string, Status> | null;
  submission_results: Record<string, unknown> | null;
}

interface BatchEntry {
  batchId: string;
  total: number;
  completedCount: number;
  failedCount: number;
  statuses: Record<string, Status>;
  results: Record<string, unknown>;
  callbackUrl?: string;
}

async function notifyCallback(url: string, payload: unknown): Promise<void> {
  void url;
  void payload;
  // No Core batch-progress receiver is registered. Never send learner-bearing
  // progress to a caller-provided URL or silently pretend it was delivered.
  throw new GradingRequestError(409, 'BATCH_CALLBACK_UNAVAILABLE', 'Legacy batch callbacks require review; use the protected status endpoint');
}

function rowToBatch(row: BatchRow): BatchEntry {
  return {
    batchId: row.id,
    total: row.total,
    completedCount: row.completed_count,
    failedCount: row.failed_count,
    callbackUrl: row.callback_url ?? undefined,
    statuses: row.submission_statuses ?? {},
    results: row.submission_results ?? {},
  };
}

export const batchStore = {
  async createBatch(batchId: string, total: number, callbackUrl?: string): Promise<BatchEntry> {
    const { rows } = await pool.query<BatchRow>(
      `INSERT INTO batches (id, total, callback_url)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET id = batches.id
       RETURNING *`,
      [batchId, total, callbackUrl ?? null],
    );
    const entry = rowToBatch(rows[0]);
    if (entry.total !== total || entry.callbackUrl) {
      throw new GradingRequestError(409, 'BATCH_CONFLICT', 'Existing batch configuration requires review');
    }
    if (callbackUrl) {
      await notifyCallback(callbackUrl, { batchId, status: 'created', total });
    }
    return entry;
  },

  async addSubmission(batchId: string, submissionId: string): Promise<void> {
    const { rows } = await pool.query<BatchRow>(
      `UPDATE batches
       SET submission_statuses = jsonb_set(submission_statuses, $2::text[], '"pending"'::jsonb, true),
           submission_ids = submission_ids || to_jsonb($3::text)
       WHERE id = $1 AND NOT (submission_statuses ? $3)
         AND jsonb_array_length(submission_ids) < total
       RETURNING callback_url`,
      [batchId, `{${submissionId}}`, submissionId],
    );
    if (rows.length === 0) {
      const prior = await batchStore.get(batchId);
      if (prior && Object.prototype.hasOwnProperty.call(prior.statuses, submissionId)) return;
      if (prior) throw new GradingRequestError(409, 'BATCH_CONFLICT', 'Batch membership limit reached');
      throw new Error('Batch not found');
    }
    const callbackUrl = rows[0].callback_url;
    if (callbackUrl) {
      await notifyCallback(callbackUrl, { batchId, status: 'pending', submissionId });
    }
  },

  async markCompleted(batchId: string, submissionId: string, result: unknown): Promise<BatchEntry> {
    const { rows } = await pool.query<BatchRow>(
      `UPDATE batches
       SET completed_count = completed_count + 1,
           failed_count = GREATEST(0, failed_count - CASE WHEN submission_statuses #>> $2::text[] = 'failed' THEN 1 ELSE 0 END),
           submission_statuses = jsonb_set(submission_statuses, $2::text[], '"completed"'::jsonb, true),
           submission_results = jsonb_set(submission_results, $2::text[], $3::jsonb, true)
       WHERE id = $1 AND submission_statuses #>> $2::text[] IN ('pending', 'failed')
       RETURNING *`,
      [batchId, `{${submissionId}}`, JSON.stringify(result)],
    );
    if (rows.length === 0) {
      const prior = await batchStore.get(batchId);
      if (prior && Object.prototype.hasOwnProperty.call(prior.statuses, submissionId)) return prior;
      if (prior) throw new GradingRequestError(409, 'BATCH_CONFLICT', 'Submission is not a batch member');
      throw new Error('Batch not found');
    }
    const entry = rowToBatch(rows[0]);
    if (entry.callbackUrl) {
      await notifyCallback(entry.callbackUrl, {
        batchId,
        status: 'progress',
        submissionId,
        completedCount: entry.completedCount,
        total: entry.total,
      });
      if (entry.completedCount + entry.failedCount >= entry.total) {
        await notifyCallback(entry.callbackUrl, {
          batchId,
          status: 'completed',
          completed: entry.completedCount,
          failed: entry.failedCount,
        });
      }
    }
    return entry;
  },

  async markFailed(batchId: string, submissionId: string, error: string): Promise<BatchEntry> {
    const { rows } = await pool.query<BatchRow>(
      `UPDATE batches
       SET failed_count = failed_count + 1,
           submission_statuses = jsonb_set(submission_statuses, $2::text[], '"failed"'::jsonb, true),
           submission_results = jsonb_set(submission_results, $2::text[], $3::jsonb, true)
       WHERE id = $1 AND submission_statuses #>> $2::text[] = 'pending'
       RETURNING *`,
      [batchId, `{${submissionId}}`, JSON.stringify({ error })],
    );
    if (rows.length === 0) {
      const prior = await batchStore.get(batchId);
      if (prior && Object.prototype.hasOwnProperty.call(prior.statuses, submissionId)) return prior;
      if (prior) throw new GradingRequestError(409, 'BATCH_CONFLICT', 'Submission is not a batch member');
      throw new Error('Batch not found');
    }
    const entry = rowToBatch(rows[0]);
    if (entry.callbackUrl) {
      await notifyCallback(entry.callbackUrl, {
        batchId,
        status: 'progress',
        submissionId,
        completedCount: entry.completedCount,
        failedCount: entry.failedCount,
        total: entry.total,
      });
      if (entry.completedCount + entry.failedCount >= entry.total) {
        await notifyCallback(entry.callbackUrl, {
          batchId,
          status: 'completed',
          completed: entry.completedCount,
          failed: entry.failedCount,
        });
      }
    }
    return entry;
  },

  async get(batchId: string): Promise<BatchEntry | undefined> {
    const { rows } = await pool.query<BatchRow>(
      'SELECT * FROM batches WHERE id = $1',
      [batchId],
    );
    if (!rows[0]) return undefined;
    return rowToBatch(rows[0]);
  },
};
