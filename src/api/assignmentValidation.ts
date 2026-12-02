import { validKey } from '../graders/mcq.js';

const QUESTION_TYPES = new Set(['mcq', 'short', 'essay', 'code']);

export type AssignmentCheck = { ok: true } | { ok: false; message: string; questionId?: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const nonBlank = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/**
 * Checks an assignment can be stored and later marked. Messages never repeat question
 * text, which can be private exam content; they name the question by id only.
 */
export function validateAssignment(body: unknown): AssignmentCheck {
  if (!isRecord(body)) return { ok: false, message: 'The assignment must be a JSON object.' };
  if (!nonBlank(body.id)) return { ok: false, message: 'The assignment needs a non-blank id.' };
  if (!Array.isArray(body.questions)) return { ok: false, message: 'The assignment needs a list of questions.' };

  const seen = new Set<string>();
  for (const [index, question] of body.questions.entries()) {
    if (!isRecord(question)) return { ok: false, message: `Question ${index + 1} must be an object.` };
    if (!nonBlank(question.id)) return { ok: false, message: `Question ${index + 1} needs a non-blank id.` };
    const id = question.id;
    if (seen.has(id)) return { ok: false, message: `Question id "${id}" is used more than once.`, questionId: id };
    seen.add(id);
    if (typeof question.type !== 'string' || !QUESTION_TYPES.has(question.type)) {
      return { ok: false, message: `Question "${id}" has an unsupported type.`, questionId: id };
    }
    if (question.type === 'mcq') {
      const options = question.options;
      if (!Array.isArray(options) || options.length === 0 || !options.every(nonBlank)) {
        return { ok: false, message: `Multiple-choice question "${id}" needs a list of text options.`, questionId: id };
      }
      if (!validKey(question)) {
        return {
          ok: false,
          message: `Multiple-choice question "${id}" needs correctOptionIndex: a whole number that points at one of its options.`,
          questionId: id,
        };
      }
    }
  }
  return { ok: true };
}
