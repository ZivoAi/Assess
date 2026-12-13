import { Grader, GradeDetail, Question } from '../types.js';

import { validateMarkingScheme, validateCriterionAwards } from './markingScheme.js';

export class GraderRegistry {
  private graders: Record<string, Grader> = {};

  register(type: string, grader: Grader) {
    this.graders[type] = grader;
  }

  get(type: string): Grader | undefined {
    return this.graders[type];
  }
}

export async function runGradingPipeline(questions: Question[], answers: Record<string, unknown>, registry: GraderRegistry, submissionId: string) {
  if (!questions.length) throw new Error('No assessment questions; no mark confirmed. Teacher review is required.');
  // Validate all weights before any potentially paid grading call.
  const seen = new Set<string>();
  for (const q of questions) {
    if (!q || typeof q.id !== 'string' || !q.id.trim() || seen.has(q.id) ||
        !['mcq', 'short', 'essay'].includes(q.type) || !registry.get(q.type) ||
        (q.markingScheme !== undefined && q.type !== 'essay')) {
      throw new Error('Invalid or unsupported assessment question; no mark confirmed. Teacher review is required.');
    }
    seen.add(q.id);
    // Until ML-09 is reconciled, only the structured essay path negotiates
    // language contracts on this branch. Never silently grade other metadata.
    const metadata = q as Question & { language?: unknown; feedbackLanguage?: unknown };
    const languages = [metadata.language, metadata.feedbackLanguage];
    if (languages.some(value => value !== undefined)) {
      if (process.env.ZIVO_LANGUAGE_ENABLED !== 'true' ||
          languages.some(value => value !== undefined && !['en', 'sn', 'nd'].includes(value as string)) ||
          q.type !== 'essay' || q.markingScheme === undefined) {
        throw new Error('Assessment language unavailable; no mark confirmed. Teacher review is required.');
      }
    }
    if (q.maxMarks !== undefined && (typeof q.maxMarks !== 'number' ||
        !Number.isFinite(q.maxMarks) || q.maxMarks <= 0 || q.maxMarks > 10000)) {
      throw new Error('Invalid question weight; no mark confirmed. Teacher review is required.');
    }
  }
  const schemes = new Map(questions.filter(q => q.markingScheme !== undefined).map(q => [q.id, validateMarkingScheme(q.markingScheme, q.maxMarks ?? NaN)]));
  const details: GradeDetail[] = [];
  let total = 0;
  let max = 0;

  for (const q of questions) {
    const grader = registry.get(q.type) as Grader;
    if (!grader) {
      throw new Error('Unsupported question type; no mark confirmed. Teacher review is required.');
    }
    const answer = answers[q.id];
    const d = await grader.grade(q, answer);
    if (!d || d.questionId !== q.id || typeof d.correct !== 'boolean' ||
        !Number.isFinite(d.score) || !Number.isFinite(d.maxScore) ||
        d.maxScore <= 0 || d.score < 0 || d.score > d.maxScore ||
        (d.requiresTeacherReview !== undefined && typeof d.requiresTeacherReview !== 'boolean')) {
      throw new Error('Invalid grading result; no mark confirmed. Teacher review is required.');
    }
    const scheme = schemes.get(q.id);
    const proposed = scheme ? validateCriterionAwards(scheme, d.criterionAwards) : undefined;
    const weighted = proposed ? { ...d, score: proposed.totalScore, maxScore: q.maxMarks!, correct: proposed.totalScore === q.maxMarks, criterionAwards: proposed.awards, requiresTeacherReview: true } : q.maxMarks === undefined ? d : {
      ...d, score: (d.score / d.maxScore) * q.maxMarks, maxScore: q.maxMarks,
    };
    details.push(weighted);
    total += weighted.score;
    max += weighted.maxScore;
    if (!Number.isFinite(total) || !Number.isFinite(max)) {
      throw new Error('Invalid grading totals; no mark confirmed. Teacher review is required.');
    }
  }

  return {
    submissionId,
    totalScore: total,
    details,
    requiresTeacherReview: true, // Pilot: Core owns final teacher approval.
  };
}

export function canAutoPublish(result: { requiresTeacherReview?: boolean; details: GradeDetail[] }): boolean {
  // Assess proposes grades only. Even deterministic marks require Core approval during the pilot.
  void result;
  return false;
}
