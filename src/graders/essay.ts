import { Grader, GradeDetail } from '../types.js';
import { gradeEssayWithCore } from '../llm/openai.js';

export class EssayGrader implements Grader {
  async grade(question: any, answer: any): Promise<GradeDetail> {
    const text = String(answer ?? '');
    if (!text.trim()) return {
      questionId: question.id, correct: false, score: 0, maxScore: 1,
      feedback: 'No answer provided.', requiresTeacherReview: true,
    };
    const language = question.language;
    const feedbackLanguage = question.feedbackLanguage;
    if (process.env.ZIVO_LANGUAGE_ENABLED === 'true') {
      for (const value of [language, feedbackLanguage]) {
        if (value !== undefined && !['en','sn','nd'].includes(value)) {
          throw new Error('Unsupported assessment language; teacher review required');
        }
      }
    }
    const result = await gradeEssayWithCore(JSON.stringify({
      question: question.prompt, rubric: question.rubric ?? {}, studentAnswer: text,
      ...(process.env.ZIVO_LANGUAGE_ENABLED === 'true' ? { assessmentLanguage: language ?? null, feedbackLanguage: feedbackLanguage ?? null } : {}),
    }));
    return {
      questionId: question.id, correct: result.score >= 0.6,
      score: result.score, maxScore: 1, feedback: result.feedback, requiresTeacherReview: true,
    };
  }
}
