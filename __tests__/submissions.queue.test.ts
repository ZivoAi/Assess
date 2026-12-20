import { coreRequest as request } from './helpers/coreRequest';
import { createApp } from '../src/app';
import * as queue from '../src/worker/queue';
import { submissionsStore } from '../src/store/submissionsStore';
import { taskFingerprint } from '../src/grader/task';

jest.mock('../src/worker/queue');
jest.mock('../src/db/client');

// Import resetMockDb after mocking so we get the mock version
import { resetMockDb } from '../src/db/__mocks__/client';

describe('Submissions queueing', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    resetMockDb();
  });

  it('enqueues grading for assignments with essay questions', async () => {
    const assignment = {
      id: 'a-essay',
      title: 'Essay test',
      questions: [{ id: 'q1', type: 'essay', prompt: 'Write about X', rubric: { modelAnswer: '...' } }]
    };

    await request(app).post('/api/assignments').send(assignment).expect(201);

    const enqueueSpy = jest.spyOn(queue, 'enqueuePreparedGradingJob').mockImplementation(async (task) => {
      await submissionsStore.createPending(task.submission.id, task.requestHash);
      return {} as Awaited<ReturnType<typeof queue.enqueuePreparedGradingJob>>;
    });

    const submission = { id: 's-e1', assignmentId: 'a-essay', studentId: 'stu1', answers: { q1: 'My essay' } };
    const res = await request(app).post('/api/submissions').send(submission).expect(202);

    expect(res.body.submissionId).toBe(submission.id);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    const [task] = enqueueSpy.mock.calls[0];
    expect(task.submission).toEqual(submission);
    expect(task.requestHash).toBe(taskFingerprint(task.submission, task.assignment));

    const record = await submissionsStore.get(submission.id);
    expect(record).toBeDefined();
    expect(record?.status).toBe('pending');
  });
});
