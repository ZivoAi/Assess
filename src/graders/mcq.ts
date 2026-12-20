import { Grader, Question } from '../types.js';
import { GradeDetail } from '../types.js';

/** A usable key is a whole number that points at one of the options (when options are given). */
export function validKey(question: any): boolean {
  const key = question?.correctOptionIndex;
  if (typeof key !== 'number' || !Number.isInteger(key) || key < 0) return false;
  return !Array.isArray(question.options) || key < question.options.length;
}

export class MCQGrader implements Grader {
  async grade(question: Pick<Question, 'id' | 'correctOptionIndex'>, answer: unknown): Promise<GradeDetail> {
    const maxScore = 1;
    // Without a usable key nothing can be confirmed, so a blank answer must not
    // match a missing key. A teacher decides; no mark is given in the meantime.
    if (!validKey(question)) {
      return {
        questionId: question?.id,
        correct: false,
        score: 0,
        maxScore,
        feedback: 'No usable answer key for this question; teacher review is required.',
        requiresTeacherReview: true,
      };
    }
    const correct = typeof answer === 'number' && answer === question.correctOptionIndex;
    return {
      questionId: question.id,
      correct,
      score: correct ? 1 : 0,
      maxScore,
      feedback: correct ? 'Correct ✔' : 'Incorrect ✖',
    };
  }
}
