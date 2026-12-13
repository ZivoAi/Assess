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
