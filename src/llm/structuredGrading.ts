import { ZIVOPAL_CORE_URL, ZIVOPAL_SERVICE_KEY } from '../config.js';
import { validateCriterionAwards, validateMarkingScheme } from '../grader/markingScheme.js';

export const STRUCTURED_GRADING_CONTRACT = 'assessment-criteria-v1';

export function parseStructuredGradingResponse(value: unknown, scheme: unknown, maxMarks: number) {
  const checked = validateMarkingScheme(scheme, maxMarks);
  const invalid = () => new Error('Invalid structured grading response; no mark confirmed. Teacher review is required.');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  const response = value as Record<string, unknown>;
  if (response.criteriaContract !== STRUCTURED_GRADING_CONTRACT ||
      response.requiresTeacherReview !== true ||
      typeof response.feedback !== 'string' || !response.feedback.trim() ||
      response.feedback.length > 8000) throw invalid();
  const result = validateCriterionAwards(checked, response.criterionAwards);
  return {
    criterionAwards: result.awards,
    score: result.totalScore,
    maxScore: maxMarks,
    feedback: response.feedback,
    requiresTeacherReview: true as const,
  };
}

/** Core must implement this contract before structured marking is enabled. */
export async function requestStructuredGrade(input: {
  question: string; studentAnswer: string; markingScheme: unknown; maxMarks: number;
  language?: 'en' | 'sn' | 'nd'; feedbackLanguage?: 'en' | 'sn' | 'nd';
}) {
  const scheme = validateMarkingScheme(input.markingScheme, input.maxMarks);
  const multilingual = input.language !== undefined || input.feedbackLanguage !== undefined;
  const unavailable = () => new Error('Structured grading unavailable; no mark confirmed. Teacher review is required.');
  if (process.env.ASSESS_STRUCTURED_GRADING_ENABLED !== 'true' ||
      !ZIVOPAL_CORE_URL || !ZIVOPAL_SERVICE_KEY ||
      (multilingual && (process.env.ZIVO_LANGUAGE_ENABLED !== 'true' ||
        [input.language, input.feedbackLanguage].some(v => v !== undefined && !['en','sn','nd'].includes(v))))) throw unavailable();
  try {
    const base = new URL(ZIVOPAL_CORE_URL);
    if (base.username || base.password || (base.protocol !== 'https:' &&
        !(base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname)))) throw unavailable();
    const response = await fetch(new URL('/api/ai/internal/assess', base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Service-Key': ZIVOPAL_SERVICE_KEY },
      body: JSON.stringify({ prompt: JSON.stringify({
        criteriaContract: STRUCTURED_GRADING_CONTRACT,
        question: input.question, studentAnswer: input.studentAnswer,
        markingScheme: scheme, maxMarks: input.maxMarks,
        ...(multilingual ? { assessmentLanguage: input.language ?? null, feedbackLanguage: input.feedbackLanguage ?? null } : {}),
      }) }),
      signal: AbortSignal.timeout(25000), redirect: 'error',
    });
    if (!response.ok) throw unavailable();
    const data = await response.json();
    if (multilingual && data?.languageContract !== 'assessment-language-v1') throw unavailable();
    return parseStructuredGradingResponse(data, scheme, input.maxMarks);
  } catch {
    throw unavailable();
  }
}
