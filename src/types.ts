export type QuestionType = 'mcq' | 'short' | 'essay' | 'code';

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  /** Server-owned assessment snapshot metadata, not learner preferences. */
  language?: 'en' | 'sn' | 'nd';
  feedbackLanguage?: 'en' | 'sn' | 'nd';
  // For MCQ
  options?: string[];
  correctOptionIndex?: number;
  // For short/essay rubrics
  rubric?: any;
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
  answers: Record<string, any>; // questionId -> answer
}

export interface GradeDetail {
  questionId: string;
  correct: boolean;
  score: number;
  maxScore: number;
  feedback?: string;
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

export interface Grader<TQuestion = any, TAnswer = any> {
  grade(question: TQuestion, answer: TAnswer): Promise<GradeDetail>;
}
