import { coreRequest as request } from './helpers/coreRequest';
import { createApp } from '../src/app';

jest.mock('../src/db/client');

import { resetMockDb } from '../src/db/__mocks__/client';

const app = createApp();

describe('API integration', () => {
  beforeEach(() => {
    resetMockDb();
  });

  it('creates assignment and grades a submission', async () => {
    const assignment = {
      id: 'a1',
      title: 'Sample',
      questions: [
        { id: 'q1', type: 'mcq', prompt: 'Pick 2', options: ['a', 'b', 'c'], correctOptionIndex: 2 },
        { id: 'q2', type: 'short', prompt: 'Capital of France?', rubric: { modelAnswer: 'Paris' } }
      ]
    };

    await request(app).post('/api/assignments').send(assignment).expect(201);

    const submission = { id: 's1', assignmentId: 'a1', studentId: 'stu1', answers: { q1: 2, q2: 'Paris' } };
    const res = await request(app).post('/api/submissions').send(submission).expect(200);

    expect(res.body.totalScore).toBeGreaterThanOrEqual(1);
    expect(res.body.details).toBeDefined();
    expect(res.body.requiresTeacherReview).toBe(true);
    expect(res.body).not.toHaveProperty('requestHash');
    expect(res.headers['cache-control']).toBe('no-store');

    const stored = await request(app).get('/api/submissions/s1/result').expect(200);
    expect(stored.headers['cache-control']).toBe('no-store');
    expect(stored.body).not.toHaveProperty('requestHash');
    expect(stored.body.result).not.toHaveProperty('requestHash');
    expect(stored.body.result.requiresTeacherReview).toBe(true);
    expect(stored.body.result.totalScore).toBe(res.body.totalScore);
  });
});
