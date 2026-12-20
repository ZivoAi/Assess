import { requestStructuredGrade } from '../src/llm/structuredGrading';
jest.mock('../src/config', () => ({ ZIVOPAL_CORE_URL: 'https://core.test', ZIVOPAL_SERVICE_KEY: 'synthetic-key' }));
const originalFetch = global.fetch;
const flags = ['ASSESS_STRUCTURED_GRADING_ENABLED', 'ZIVO_LANGUAGE_ENABLED'];
const previous = flags.map(k => process.env[k]);
const input = { question: 'Synthetic', studentAnswer: '  Amanzi  ', maxMarks: 2,
  markingScheme: { criteria: [{ id: 'a', description: 'Incazelo', maxMarks: 2 }] },
  language: 'nd' as const, feedbackLanguage: 'sn' as const };
const ack = { criteriaContract: 'assessment-criteria-v1', languageContract: 'assessment-language-v1',
  requiresTeacherReview: true, feedback: 'Synthetic', criterionAwards: [{ criterionId: 'a', score: 1 }] };
beforeEach(() => { flags.forEach(k => { process.env[k] = 'true'; }); });
afterEach(() => {
  global.fetch = originalFetch;
  flags.forEach((k, i) => { const v = previous[i]; if (v === undefined) delete process.env[k]; else process.env[k] = v; });
});
describe('Structured grading transport', () => {
  it('authenticates and preserves language and evidence', async () => {
    const fetcher = jest.fn().mockResolvedValue({ ok: true, json: async () => ack });
    global.fetch = fetcher;
    expect(await requestStructuredGrade(input)).toMatchObject({ score: 1, maxScore: 2, requiresTeacherReview: true });
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).toBe('https://core.test/api/ai/internal/assess');
    expect(options.headers['X-Service-Key']).toBe('synthetic-key');
    expect(options.redirect).toBe('error');
    expect(JSON.parse(JSON.parse(options.body).prompt)).toMatchObject({
      studentAnswer: input.studentAnswer, assessmentLanguage: 'nd', feedbackLanguage: 'sn',
      criteriaContract: 'assessment-criteria-v1',
    });
  });
  it.each([{ languageContract: undefined }, { criteriaContract: 'wrong' }, { requiresTeacherReview: false }])('rejects invalid acknowledgement %p', async patch => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ ...ack, ...patch }) });
    await expect(requestStructuredGrade(input)).rejects.toThrow(/no mark confirmed/);
  });
  it.each(flags)('blocks requests when %s is disabled', async flag => {
    process.env[flag] = 'false';
    global.fetch = jest.fn();
    await expect(requestStructuredGrade(input)).rejects.toThrow(/no mark confirmed/);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
