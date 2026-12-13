import express from 'express';
import { createHash } from 'node:crypto';
import { prepareGradingTask, GradingRequestError } from '../grader/task.js';
import { enqueuePreparedGradingJob } from '../worker/queue.js';
import { batchStore } from '../store/batchStore.js';

const router = express.Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

router.post('/', async (req, res, next) => { try {
  const { id, submissions, callbackUrl } = req.body;
  if (!Array.isArray(submissions) || submissions.length === 0) return res.status(400).send('submissions array required');
  if (submissions.length > 100 || new Set(submissions.map(s => s?.id)).size !== submissions.length || callbackUrl !== undefined) {
    throw new GradingRequestError(400, 'INVALID_BATCH', 'Use 1–100 unique submissions and poll protected status; progress callbacks are not configured');
  }
  const tasks = await Promise.all(submissions.map(submission => prepareGradingTask(submission)));

  // Bind membership and immutable question/answer snapshots to the batch identity.
  const fingerprint = createHash('sha256').update(JSON.stringify(tasks.map(task => [task.submission.id, task.requestHash]).sort())).digest('hex');
  const batchId = id ?? fingerprint;
  if (batchId !== fingerprint) {
    throw new GradingRequestError(409, 'BATCH_CONFLICT', 'Use the canonical batch identifier or omit the ID');
  }
  if (typeof batchId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(batchId)) {
    throw new GradingRequestError(400, 'INVALID_BATCH', 'A stable batch ID is required');
  }
  const batch = await batchStore.createBatch(batchId, submissions.length);
  if (Object.keys(batch.statuses).some(key => !submissions.some(s => s.id === key))) {
    throw new GradingRequestError(409, 'BATCH_CONFLICT', 'This batch ID belongs to different submissions');
  }

  // Register every member before any worker can report progress.
  for (const s of submissions) await batchStore.addSubmission(batchId, s.id);
  for (const task of tasks) {
    // Use the exact snapshot bound to the canonical batch identifier.
    await enqueuePreparedGradingJob(task, { batchId });
  }

  res.status(202).json({ batchId, status: 'accepted', statusUrl: `/api/batches/${batchId}` });
} catch (error) { next(error); } });

router.get('/:id', async (req, res) => {
  const b = await batchStore.get(req.params.id);
  if (!b) return res.status(404).send('Not found');
  const results = Object.fromEntries(Object.entries(b.results).map(([id, value]) => {
    if (!value || typeof value !== 'object') return [id, value];
    const safe: Record<string, unknown> = { ...value };
    delete safe.requestHash;
    return [id, safe];
  }));
  res.json({ batchId: b.batchId, total: b.total, completedCount: b.completedCount,
    failedCount: b.failedCount, statuses: b.statuses, results });
});

export { router as batchesRouter };
