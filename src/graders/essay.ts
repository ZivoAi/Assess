import { Grader, GradeDetail, Question } from '../types.js';
import { gradeEssayWithCore } from '../llm/openai.js';

export class EssayGrader implements Grader<Question, unknown> {
  async grade(question: Question, answer: unknown): Promise<GradeDetail> {
    const text = String(answer ?? '');
    if (!text.trim()) return {
      questionId: question.id, correct: false, score: 0, maxScore: 1,
      feedback: 'No answer provided.', requiresTeacherReview: true,
    };
    const language = question.language;
    const feedbackLanguage = question.feedbackLanguage;
    const hasLanguage = language !== undefined || feedbackLanguage !== undefined;
    const enabled = hasLanguage && process.env.ZIVO_LANGUAGE_ENABLED === 'true';
    if (hasLanguage && (!enabled || [language, feedbackLanguage].some(value =>
      value !== undefined && !['en', 'sn', 'nd'].includes(value)))) {
      throw new Error('Unsupported assessment language; teacher review required');
    }
    const result = await gradeEssayWithCore(JSON.stringify({
      question: question.prompt, rubric: question.rubric ?? {}, studentAnswer: text,
      ...(enabled ? { assessmentLanguage: language ?? null, feedbackLanguage: feedbackLanguage ?? null } : {}),
    }), enabled);
    return {
      questionId: question.id, correct: result.score >= 0.6,
      score: result.score, maxScore: 1, feedback: result.feedback, requiresTeacherReview: true,
    };
  }
}
