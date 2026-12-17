import { EssayGrader } from '../src/graders/essay';
import { requestStructuredGrade, parseStructuredGradingResponse } from '../src/llm/structuredGrading';
import { gradeEssayWithCore } from '../src/llm/openai';

jest.mock('../src/llm/structuredGrading', () => ({
  ...jest.requireActual('../src/llm/structuredGrading'),
  requestStructuredGrade: jest.fn(),
}));
jest.mock('../src/llm/openai', () => ({ gradeEssayWithCore: jest.fn() }));

const scheme = { criteria: [{ id: 'a', description: 'Incazelo', maxMarks: 4 }] };
const question = { id: 'q', prompt: 'Synthetic', maxMarks: 4, markingScheme: scheme, language: 'nd' as const, feedbackLanguage: 'sn' as const };
const response = { criteriaContract: 'assessment-criteria-v1', requiresTeacherReview: true, feedback: 'Synthetic feedback', criterionAwards: [{ criterionId: 'a', score: 2 }] };

describe('Structured essay pilot', () => {
  const previousLanguageFlag = process.env.ZIVO_LANGUAGE_ENABLED;
  beforeEach(() => { jest.resetAllMocks(); process.env.ZIVO_LANGUAGE_ENABLED = 'true'; });
  afterEach(() => {
    if (previousLanguageFlag === undefined) delete process.env.ZIVO_LANGUAGE_ENABLED;
    else process.env.ZIVO_LANGUAGE_ENABLED = previousLanguageFlag;
  });
  it('preserves original evidence and language metadata', async () => {
    (requestStructuredGrade as jest.Mock).mockResolvedValue(parseStructuredGradingResponse(response, scheme, 4));
    const result = await new EssayGrader().grade(question, '  Amanzi  ');
    expect(requestStructuredGrade).toHaveBeenCalledWith(expect.objectContaining({ studentAnswer: '  Amanzi  ', language: 'nd', feedbackLanguage: 'sn' }));
    expect(result).toMatchObject({ score: 2, maxScore: 4, requiresTeacherReview: true });
    expect(gradeEssayWithCore).not.toHaveBeenCalled();
  });
  it('does not fall back when structured grading fails', async () => {
    (requestStructuredGrade as jest.Mock).mockRejectedValue(new Error('Unavailable'));
    await expect(new EssayGrader().grade(question, 'Synthetic')).rejects.toThrow('Unavailable');
    expect(gradeEssayWithCore).not.toHaveBeenCalled();
  });
  it('handles blank answers without AI expenditure', async () => {
    const result = await new EssayGrader().grade(question, ' ');
    expect(result).toMatchObject({ score: 0, criterionAwards: [{ criterionId: 'a', score: 0 }], requiresTeacherReview: true });
    expect(requestStructuredGrade).not.toHaveBeenCalled();
  });
  it('rejects object answers', async () => {
    await expect(new EssayGrader().grade(question, { score: 4 })).rejects.toThrow(/no mark confirmed/);
    expect(requestStructuredGrade).not.toHaveBeenCalled();
  });
  it.each([{ criteriaContract: 'unknown' }, { requiresTeacherReview: false }, { feedback: '' }, { criterionAwards: [{ criterionId: 'a', score: 5 }] }])('rejects invalid response %p', patch => {
    expect(() => parseStructuredGradingResponse({ ...response, ...patch }, scheme, 4)).toThrow(/no mark confirmed/);
  });
});
