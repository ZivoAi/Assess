import { GraderRegistry, runGradingPipeline, canAutoPublish } from '../src/grader/core';
import { GradeDetail, Question } from '../src/types';

const question: Question = { id: 'q1', type: 'essay', prompt: 'Synthetic question' };
const valid: GradeDetail = { questionId: 'q1', correct: false, score: 0.5, maxScore: 1, requiresTeacherReview: true };

function run(detail: unknown) {
  const registry = new GraderRegistry();
  registry.register('essay', { grade: async () => detail as GradeDetail });
  return runGradingPipeline([question], { q1: 'Synthetic answer' }, registry, 'synthetic');
}

describe('Pilot grading integrity', () => {
  it.each([
    ['negative score', { ...valid, score: -1 }],
    ['excess score', { ...valid, score: 2 }],
    ['NaN score', { ...valid, score: NaN }],
    ['infinite score', { ...valid, score: Infinity }],
    ['zero maximum', { ...valid, maxScore: 0 }],
    ['infinite maximum', { ...valid, maxScore: Infinity }],
    ['wrong question', { ...valid, questionId: 'q2' }],
    ['invalid correctness', { ...valid, correct: 'false' }],
    ['invalid review flag', { ...valid, requiresTeacherReview: 'false' }],
    ['missing result', null],
  ])('rejects %s', async (_name, detail) => {
    await expect(run(detail)).rejects.toThrow(/no mark confirmed/);
  });

  it('preserves legitimate partial credit and teacher review', async () => {
    const result = await run(valid);
    expect(result.totalScore).toBe(0.5);
    expect(canAutoPublish(result)).toBe(false);
  });

  it('accepts a legitimate zero without inventing credit', async () => {
    const result = await run({ ...valid, score: 0 });
    expect(result.totalScore).toBe(0);
    expect(canAutoPublish(result)).toBe(false);
  });
});
