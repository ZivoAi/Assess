import { GraderRegistry, runGradingPipeline, canAutoPublish } from '../src/grader/core';
import { Question } from '../src/types';

const question: Question = {
  id: 'q1', type: 'essay', prompt: 'Synthetic question', maxMarks: 5,
  markingScheme: { criteria: [
    { id: 'a', description: 'Tsananguro', maxMarks: 2 },
    { id: 'b', description: 'Incazelo', maxMarks: 3 },
  ] },
};
const awards = [{ criterionId: 'a', score: 1 }, { criterionId: 'b', score: 2 }];
function setup(proposed: unknown = awards) {
  const grade = jest.fn(async () => ({
    questionId: 'q1', correct: true, score: 1, maxScore: 1,
    requiresTeacherReview: false, criterionAwards: proposed as typeof awards,
  }));
  const registry = new GraderRegistry();
  registry.register('essay', { grade });
  return { grade, registry };
}

describe('Structured pilot marking', () => {
  it('calculates marks from criteria and forces teacher review', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([question], {}, registry, 'synthetic');
    expect(result.totalScore).toBe(3);
    expect(result.details[0]).toMatchObject({ score: 3, maxScore: 5, correct: false, requiresTeacherReview: true });
    expect(canAutoPublish(result)).toBe(false);
  });
  it.each([
    ['missing criterion', [awards[0]]],
    ['duplicate criterion', [awards[0], awards[0]]],
    ['unknown criterion', [awards[0], { criterionId: 'c', score: 2 }]],
    ['excess marks', [awards[0], { criterionId: 'b', score: 4 }]],
    ['negative marks', [awards[0], { criterionId: 'b', score: -1 }]],
    ['nonfinite marks', [awards[0], { criterionId: 'b', score: NaN }]],
    ['missing awards', null],
  ])('rejects %s', async (_label, proposed) => {
    const { registry } = setup(proposed);
    await expect(runGradingPipeline([question], {}, registry, 'synthetic')).rejects.toThrow(/no mark confirmed/);
  });
  it('rejects inconsistent rubric totals before calling a grader', async () => {
    const { registry, grade } = setup();
    await expect(runGradingPipeline([{ ...question, maxMarks: 6 }], {}, registry, 'synthetic')).rejects.toThrow(/no mark confirmed/);
    expect(grade).not.toHaveBeenCalled();
  });
  it('ignores learner-supplied criterion awards when calculating marks', async () => {
    const { registry } = setup();
    const result = await runGradingPipeline([question], { q1: { criterionAwards: [{ criterionId: 'a', score: 2 }, { criterionId: 'b', score: 3 }] } }, registry, 'synthetic');
    expect(result.totalScore).toBe(3);
  });
});
