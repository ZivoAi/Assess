export type QuestionType = 'mcq' | 'short' | 'essay' | 'code';

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  /** Optional server-owned question weight; legacy questions retain native grader scale. */
  maxMarks?: number;
  markingScheme?: import('./grader/markingScheme.js').MarkingScheme;
  /** Server-owned assessment snapshot metadata, never a learner preference. */
  language?: 'en' | 'sn' | 'nd';
  feedbackLanguage?: 'en' | 'sn' | 'nd';
  // For MCQ
  options?: string[];
  correctOptionIndex?: number;
  // For short/essay rubrics
  rubric?: Record<string, unknown>;
}

export interface Assignment {
  id: string;
  title: string;
  questions: Question[];
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  answers: Record<string, unknown>; // questionId -> answer
}

export interface GradeDetail {
  questionId: string;
  correct: boolean;
  score: number;
  maxScore: number;
  feedback?: string;
  criterionAwards?: import('./grader/markingScheme.js').CriterionAward[];
  requiresTeacherReview?: boolean;
}

export interface GradeResult {
  /** Internal replay binding; never a learner identity or provider credential. */
  requestHash?: string;
  submissionId: string;
  totalScore: number;
  details: GradeDetail[];
  requiresTeacherReview?: boolean;
}

export interface Grader<TQuestion = Question, TAnswer = unknown> {
  grade(question: TQuestion, answer: TAnswer): Promise<GradeDetail>;
}
