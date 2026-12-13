export interface MarkingCriterion {
  id: string;
  description: string;
  maxMarks: number;
}

export interface MarkingScheme {
  criteria: MarkingCriterion[];
}

/** Validate teacher-owned criteria before grading; never infer marks from learner text. */
export function validateMarkingScheme(value: unknown, maxMarks: number): MarkingScheme {
  const invalid = () => new Error('Invalid marking scheme; no mark confirmed. Teacher review is required.');
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      !Number.isFinite(maxMarks) || maxMarks <= 0 || maxMarks > 10000) throw invalid();
  const criteria = (value as MarkingScheme).criteria;
  if (!Array.isArray(criteria) || criteria.length === 0 || criteria.length > 100) throw invalid();
  const seen = new Set<string>();
  let total = 0;
  const checked = criteria.map(c => {
    if (!c || typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(c.id) ||
        seen.has(c.id) || typeof c.description !== 'string' || !c.description.trim() ||
        c.description.length > 4000 || typeof c.maxMarks !== 'number' ||
        !Number.isFinite(c.maxMarks) || c.maxMarks <= 0 || c.maxMarks > maxMarks) throw invalid();
    seen.add(c.id);
    total += c.maxMarks;
    return { id: c.id, description: c.description, maxMarks: c.maxMarks };
  });
  if (Math.abs(total - maxMarks) > 1e-9) throw invalid();
  return { criteria: checked };
}

export interface CriterionAward {
  criterionId: string;
  score: number;
  feedback?: string;
}

/** Untrusted proposed awards must cover each criterion exactly once. */
export function validateCriterionAwards(scheme: MarkingScheme, value: unknown): {
  awards: CriterionAward[]; totalScore: number; requiresTeacherReview: true;
} {
  const invalid = () => new Error('Invalid criterion awards; no mark confirmed. Teacher review is required.');
  if (!Array.isArray(value) || value.length !== scheme.criteria.length) throw invalid();
  const limits = new Map(scheme.criteria.map(c => [c.id, c.maxMarks]));
  const seen = new Set<string>();
  let totalScore = 0;
  const awards = value.map(a => {
    if (!a || typeof a.criterionId !== 'string' || !limits.has(a.criterionId) ||
        seen.has(a.criterionId) || typeof a.score !== 'number' || !Number.isFinite(a.score) ||
        a.score < 0 || a.score > limits.get(a.criterionId)! ||
        (a.feedback !== undefined && (typeof a.feedback !== 'string' || a.feedback.length > 4000))) throw invalid();
    seen.add(a.criterionId);
    totalScore += a.score;
    return { criterionId: a.criterionId, score: a.score, ...(a.feedback === undefined ? {} : { feedback: a.feedback }) };
  });
  if (!Number.isFinite(totalScore)) throw invalid();
  return { awards, totalScore, requiresTeacherReview: true };
}
