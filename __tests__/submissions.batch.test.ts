import { coreRequest as request } from './helpers/coreRequest';
import axios from 'axios';
import { createApp } from '../src/app';
import * as queue from '../src/worker/queue';
import { batchStore } from '../src/store/batchStore';

jest.mock('../src/worker/queue');
jest.mock('axios');
jest.mock('../src/db/client');

import { resetMockDb } from '../src/db/__mocks__/client';

describe('Batch submissions', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    resetMockDb();
    (axios.post as jest.Mock).mockResolvedValue({ status: 200 });
  });

  it('creates a batch and enqueues jobs', async () => {
    const enqueueSpy = jest.spyOn(queue, 'enqueuePreparedGradingJob').mockResolvedValue({} as Awaited<ReturnType<typeof queue.enqueuePreparedGradingJob>>);
    await request(app).post('/api/assignments').send({
      id: 'a1', title: 'Synthetic', questions: [{ id: 'q1', type: 'mcq', prompt: 'Synthetic', options: ['A'], correctOptionIndex: 0 }],
    }).expect(201);

    const submissions = [
      { id: 's1', assignmentId: 'a1', studentId: 'stu1', answers: {} },
      { id: 's2', assignmentId: 'a1', studentId: 'stu2', answers: {} }
    ];

    const res = await request(app).post('/api/batches').send({ submissions }).expect(202);
    expect(res.body.batchId).toBeDefined();
    expect(enqueueSpy).toHaveBeenCalledTimes(2);
    expect(enqueueSpy.mock.calls.map(([task]) => task.submission)).toEqual(submissions);
    expect(enqueueSpy.mock.calls.every(([, opts]) => opts?.batchId === res.body.batchId)).toBe(true);

    const b = await batchStore.get(res.body.batchId);
    expect(b).toBeDefined();
    expect(b?.total).toBe(2);
    expect(Object.keys(b?.statuses || {}).length).toBe(2);
    await batchStore.markCompleted(res.body.batchId, 's1', {
      submissionId: 's1', requestHash: 'synthetic-private-fingerprint',
      totalScore: 0, details: [], requiresTeacherReview: true,
    });
    const status = await request(app).get('/api/batches/' + res.body.batchId).expect(200);
    expect(status.headers['cache-control']).toBe('no-store');
    expect(status.body).not.toHaveProperty('callbackUrl');
    expect(status.body.results.s1).not.toHaveProperty('requestHash');
    expect(status.body.results.s1.requiresTeacherReview).toBe(true);
    const retry = await request(app).post('/api/batches').send({ submissions: [...submissions].reverse() }).expect(202);
    expect(retry.body.batchId).toBe(res.body.batchId);
    await request(app).post('/api/batches').send({ id: 'arbitrary', submissions }).expect(409);
  });
});
