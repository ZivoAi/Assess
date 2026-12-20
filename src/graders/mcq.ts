import { Grader } from '../types.js';
import { GradeDetail } from '../types.js';

/** A usable key is a whole number that points at one of the options (when options are given). */
export function validKey(question: unknown): boolean {
  if (!question || typeof question !== 'object') return false;
  const { correctOptionIndex: key, options } = question as { correctOptionIndex?: unknown; options?: unknown };
  if (typeof key !== 'number' || !Number.isInteger(key) || key < 0) return false;
  return !Array.isArray(options) || key < options.length;
}

export class MCQGrader implements Grader {
  async grade(question: { id: string; correctOptionIndex?: unknown; options?: unknown } | null | undefined, answer: unknown): Promise<GradeDetail> {
    const maxScore = 1;
    // Without a usable key nothing can be confirmed, so a blank answer must not
    // match a missing key. A teacher decides; no mark is given in the meantime.
    if (!validKey(question)) {
      return {
        questionId: question?.id ?? '',
        correct: false,
        score: 0,
        maxScore,
        feedback: 'No usable answer key for this question; teacher review is required.',
        requiresTeacherReview: true,
      };
    }
    const correct = typeof answer === 'number' && answer === question?.correctOptionIndex;
    return {
      questionId: question?.id ?? '',
      correct,
      score: correct ? 1 : 0,
      maxScore,
      feedback: correct ? 'Correct ✔' : 'Incorrect ✖',
    };
  }
}
