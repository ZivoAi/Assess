import { GraderRegistry, runGradingPipeline } from '../src/grader/core';
import { Question } from '../src/types';

const q: Question = { id: 'q1', type: 'essay', prompt: 'Synthetic' };
describe('Pilot assessment preflight', () => {
  it.each([
    { ...q },
    { ...q, id: '' },
    { ...q, id: 'q2', type: 'code' },
    { ...q, id: 'q2', type: 'short' },
    { ...q, id: 'q2', type: 'mcq', maxMarks: 1, markingScheme: { criteria: [{ id: 'a', description: 'Synthetic', maxMarks: 1 }] } },
  ])('rejects invalid or unavailable later questions before grading %p', async invalid => {
    const grade = jest.fn(async () => ({ questionId: 'q1', score: 1, maxScore: 1, correct: true }));
    const registry = new GraderRegistry();
    registry.register('essay', { grade });
    registry.register('mcq', { grade });
    await expect(runGradingPipeline([q, invalid as Question], {}, registry, 'synthetic')).rejects.toThrow(/no mark confirmed/);
    expect(grade).not.toHaveBeenCalled();
  });
});
