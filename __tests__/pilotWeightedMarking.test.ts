import { GraderRegistry, runGradingPipeline, canAutoPublish } from '../src/grader/core';
import { Question } from '../src/types';

const question: Question = { id: 'q1', type: 'essay', prompt: 'Synthetic question' };

function setup() {
  const grade = jest.fn(async (q: Question) => ({
    questionId: q.id, correct: false, score: 0.4, maxScore: 1, requiresTeacherReview: true,
  }));
  const registry = new GraderRegistry();
  registry.register('essay', { grade });
  return { grade, registry };
}

describe('Pilot weighted marking', () => {
  it('scales partial credit and preserves review', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([{ ...question, maxMarks: 10 }], {}, registry, 'synthetic');
    expect(result.totalScore).toBe(4);
    expect(result.details[0]).toMatchObject({ score: 4, maxScore: 10, requiresTeacherReview: true });
    expect(canAutoPublish(result)).toBe(false);
  });

  it('retains legacy scale when no weight is supplied', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([question], {}, registry, 'synthetic');
    expect(result.totalScore).toBe(0.4);
    expect(result.details[0].maxScore).toBe(1);
  });

  it('combines weighted and legacy questions', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([question, { ...question, id: 'q2', maxMarks: 5 }], {}, registry, 'synthetic');
    expect(result.totalScore).toBeCloseTo(2.4);
  });

  it.each([0, -1, NaN, Infinity, 10001, '5', null])('rejects invalid weight %p before grading any question', async weight => {
    const { grade, registry } = setup();
    await expect(runGradingPipeline([question, { ...question, id: 'q2', maxMarks: weight as number }], {}, registry, 'synthetic'))
      .rejects.toThrow(/no mark confirmed/);
    expect(grade).not.toHaveBeenCalled();
  });

  it('does not read weights from learner answers', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([{ ...question, maxMarks: 5 }], { q1: { maxMarks: 10000 } }, registry, 'synthetic');
    expect(result.details[0].maxScore).toBe(5);
    expect(result.totalScore).toBe(2);
  });
});
