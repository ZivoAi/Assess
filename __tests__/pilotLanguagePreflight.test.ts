import { EssayGrader } from '../src/graders/essay';
import { ShortAnswerGrader } from '../src/graders/shortAnswer';
import { GraderRegistry, runGradingPipeline } from '../src/grader/core';
import { Question } from '../src/types';

const base = { id: 'q', type: 'essay' as const, prompt: 'Synthetic', maxMarks: 1,
  markingScheme: { criteria: [{ id: 'a', description: 'Incazelo', maxMarks: 1 }] } };
const previous = process.env.ZIVO_LANGUAGE_ENABLED;
afterEach(() => {
  if (previous === undefined) delete process.env.ZIVO_LANGUAGE_ENABLED;
  else process.env.ZIVO_LANGUAGE_ENABLED = previous;
});
function setup() {
  const grade = jest.fn(async () => ({ questionId: 'q', correct: true, score: 1, maxScore: 1,
    criterionAwards: [{ criterionId: 'a', score: 1 }] }));
  const registry = new GraderRegistry();
  registry.register('essay', { grade });
  registry.register('short', { grade });
  return { registry, grade };
}
describe('Pilot language preflight', () => {
  it.each(['sn', 'nd', 'en'])('accepts enabled structured metadata %s', async language => {
    process.env.ZIVO_LANGUAGE_ENABLED = 'true';
    const { registry, grade } = setup();
    const result = await runGradingPipeline([{ ...base, language } as Question], {}, registry, 'synthetic');
    expect(grade).toHaveBeenCalledTimes(1);
    expect(result.requiresTeacherReview).toBe(true);
  });
  it.each([
    { language: 'sn', enabled: 'false' },
    { language: 'fr', enabled: 'true' },
    { language: null, enabled: 'true' },
    { feedbackLanguage: 'fr', enabled: 'true' },
    { language: 'nd', enabled: 'true', markingScheme: undefined },
    { language: 'sn', enabled: 'true', type: 'short', markingScheme: undefined },
  ])('rejects unsupported language pathway %p', async ({ enabled, ...patch }) => {
    process.env.ZIVO_LANGUAGE_ENABLED = enabled;
    const { registry, grade } = setup();
    await expect(runGradingPipeline([{ ...base, ...patch } as Question], {}, registry, 'synthetic')).rejects.toThrow(/no mark confirmed/);
    expect(grade).not.toHaveBeenCalled();
  });
});

it('rejects direct grader calls that would bypass structured language preflight', async () => {
  process.env.ZIVO_LANGUAGE_ENABLED = 'true';
  await expect(new EssayGrader().grade({id:'q',prompt:'Synthetic',language:'sn'},'Mvura')).rejects.toThrow(/no mark confirmed/);
  await expect(new ShortAnswerGrader().grade({id:'q',language:'nd',rubric:{modelAnswer:'Amanzi'}},'Amanzi')).rejects.toThrow(/no mark confirmed/);
  process.env.ZIVO_LANGUAGE_ENABLED = 'false';
  await expect(new EssayGrader().grade({...base,language:'sn'},'')).rejects.toThrow(/no mark confirmed/);
});
