import express from 'express';
import { Submission } from '../types.js';
import { gradeStoredTask } from '../grader/stored.js';
import { prepareGradingTask } from '../grader/task.js';
import { submissionsStore } from '../store/submissionsStore.js';
import { enqueuePreparedGradingJob } from '../worker/queue.js';

const router = express.Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

function privateResult<T extends { requestHash?: string }>(result: T) {
  const { requestHash: _internal, ...safe } = result;
  return safe;
}

// POST a submission. If the assignment contains heavy question types (essay/code)
// we enqueue a job and return 202 Accepted with a result URL. Otherwise grade synchronously.
router.post('/', async (req, res, next) => { try {
  const task = await prepareGradingTask(req.body);
  const s = task.submission, assignment = task.assignment;

  const hasHeavy = assignment.questions.some((q) => q.type === 'essay' || q.type === 'code');

  if (hasHeavy) {
    // Create pending entry and enqueue
    await enqueuePreparedGradingJob(task);
    return res.status(202).json({ submissionId: s.id, status: 'accepted', resultUrl: `/api/submissions/${s.id}/result` });
  }

  await submissionsStore.createPending(s.id, task.requestHash);
  const result = await gradeStoredTask(task);
  res.json(privateResult(result));
} catch (error) { next(error); } });

// GET grading result/status
router.get('/:id/result', async (req, res) => {
  const r = await submissionsStore.get(req.params.id);
  if (!r) return res.status(404).send('No record');
  res.json({ submissionId: r.submissionId, status: r.status, error: r.error,
    result: r.result ? privateResult(r.result) : undefined });
});

export { router as submissionsRouter };
