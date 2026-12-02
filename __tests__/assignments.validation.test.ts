import { coreRequest as request } from './helpers/coreRequest';
import { createApp } from '../src/app';

jest.mock('../src/db/client');

import { resetMockDb } from '../src/db/__mocks__/client';

const app = createApp();
const create = (body: unknown) => request(app).post('/api/assignments').send(body as object);
const mcq = (extra: Record<string, unknown> = {}) =>
  ({ id: 'q1', type: 'mcq', prompt: 'Pick one', options: ['a', 'b', 'c'], correctOptionIndex: 1, ...extra });
// A fresh id per assignment: the mock database is shared across tests in this file.
let next = 0;
const assignment = (questions: unknown[], extra: Record<string, unknown> = {}) =>
  ({ id: `a${++next}`, title: 'Synthetic', questions, ...extra });

describe('POST /api/assignments validation', () => {
  beforeEach(() => resetMockDb());

  it('accepts a well-formed multiple-choice, short, essay and code assignment', async () => {
    const res = await create(assignment([
      mcq(),
      mcq({ id: 'q0', options: ['only'], correctOptionIndex: 0 }),
      { id: 'q2', type: 'short', prompt: 'Capital?', rubric: { modelAnswer: 'Paris' } },
      { id: 'q3', type: 'essay', prompt: 'Discuss' },
      { id: 'q4', type: 'code', prompt: 'Write it' },
    ]));
    expect(res.status).toBe(201);
    expect((await request(app).get(`/api/assignments/${res.body.id}`)).body.questions).toHaveLength(5);
  });

  it.each([
    ['no answer key', { correctOptionIndex: undefined }],
    ['a null key', { correctOptionIndex: null }],
    ['a negative key', { correctOptionIndex: -1 }],
    ['a fractional key', { correctOptionIndex: 1.5 }],
    ['a text key', { correctOptionIndex: '1' }],
    ['a key beyond the options', { correctOptionIndex: 3 }],
    ['no options', { options: undefined }],
    ['empty options', { options: [], correctOptionIndex: 0 }],
    ['non-text options', { options: ['a', 2], correctOptionIndex: 0 }],
  ])('refuses a multiple-choice question with %s, and stores nothing', async (_name, change) => {
    const body = assignment([mcq(change)]);
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_ASSIGNMENT');
    expect(res.body.questionId).toBe('q1');
    expect((await request(app).get(`/api/assignments/${body.id}`)).status).toBe(404);
  });

  it('names the offending question when only one of several is wrong', async () => {
    const res = await create(assignment([mcq(), mcq({ id: 'q2', correctOptionIndex: undefined })]));
    expect(res.status).toBe(400);
    expect(res.body.questionId).toBe('q2');
  });

  it.each([
    ['a missing id', assignment([mcq()], { id: undefined })],
    ['a blank id', assignment([mcq()], { id: '  ' })],
    ['no questions list', { id: 'a1', title: 'Synthetic' }],
    ['questions that are not a list', assignment('nope' as unknown as unknown[])],
    ['a question that is not an object', assignment(['q1'])],
    ['a question with no id', assignment([mcq({ id: undefined })])],
    ['an unsupported question type', assignment([{ id: 'q1', type: 'telepathy', prompt: 'x' }])],
    ['two questions with one id', assignment([mcq(), mcq()])],
    ['a body that is not an object', 'nope'],
  ])('refuses %s', async (_name, body) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_ASSIGNMENT');
  });

  it('does not echo the question text back in the error', async () => {
    const res = await create(assignment([mcq({ prompt: 'PRIVATE-EXAM-TEXT', correctOptionIndex: undefined })]));
    expect(JSON.stringify(res.body)).not.toContain('PRIVATE-EXAM-TEXT');
  });
});
