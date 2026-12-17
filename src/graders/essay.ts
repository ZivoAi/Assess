import { assertAssessmentLanguage } from '../grader/languagePolicy.js';
import { Grader, GradeDetail, Question } from '../types.js';
import { gradeEssayWithCore } from '../llm/openai.js';

import { requestStructuredGrade } from '../llm/structuredGrading.js';
import { validateMarkingScheme } from '../grader/markingScheme.js';

export class EssayGrader implements Grader<Pick<Question, 'id' | 'prompt' | 'rubric' | 'markingScheme' | 'maxMarks' | 'language' | 'feedbackLanguage'>, unknown> {
  async grade(question: Pick<Question, 'id' | 'prompt' | 'rubric' | 'markingScheme' | 'maxMarks' | 'language' | 'feedbackLanguage'>, answer: unknown): Promise<GradeDetail> {
    assertAssessmentLanguage('essay', question);
    const text = String(answer ?? '');
    if (question.markingScheme !== undefined) {
      const maxMarks = question.maxMarks ?? NaN;
      const scheme = validateMarkingScheme(question.markingScheme, maxMarks);
      if (typeof answer !== 'string' && answer !== undefined && answer !== null) {
        throw new Error('Invalid written answer; no mark confirmed. Teacher review is required.');
      }
      if (!text.trim()) {
        return {
          questionId: question.id, correct: false, score: 0, maxScore: maxMarks,
          criterionAwards: scheme.criteria.map(c => ({ criterionId: c.id, score: 0 })),
          requiresTeacherReview: true,
        };
      }
      const result = await requestStructuredGrade({
        question: question.prompt, studentAnswer: text, markingScheme: scheme,
        maxMarks, language: question.language, feedbackLanguage: question.feedbackLanguage,
      });
      return { ...result, questionId: question.id, correct: result.score === result.maxScore };
    }
    if (!text.trim()) return {
      questionId: question.id, correct: false, score: 0, maxScore: 1,
      feedback: 'No answer provided.', requiresTeacherReview: true,
    };
    const result = await gradeEssayWithCore(JSON.stringify({
      question: question.prompt, rubric: question.rubric ?? {}, studentAnswer: text,
    }));
    return {
      questionId: question.id, correct: result.score >= 0.6,
      score: result.score, maxScore: 1, feedback: result.feedback, requiresTeacherReview: true,
    };
  }
}
