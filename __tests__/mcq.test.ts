import { MCQGrader } from '../src/graders/mcq';
import { GraderRegistry, runGradingPipeline, canAutoPublish } from '../src/grader/core';

describe('MCQGrader', () => {
  it('marks correct answers as correct', async () => {
    const grader = new MCQGrader();
    const q = { id: 'q1', correctOptionIndex: 2 };
    const r = await grader.grade(q, 2);
    expect(r.correct).toBe(true);
    expect(r.score).toBe(1);
  });

  it('marks wrong answers as incorrect', async () => {
    const grader = new MCQGrader();
    const q = { id: 'q1', correctOptionIndex: 1 };
    const r = await grader.grade(q, 0);
    expect(r.correct).toBe(false);
    expect(r.score).toBe(0);
  });

  it('gives no marks for a blank answer when the question has no answer key', async () => {
    const grader = new MCQGrader();
    for (const blank of [undefined, null, '']) {
      const r = await grader.grade({ id: 'q1', options: ['a', 'b'] }, blank);
      expect(r.correct).toBe(false);
      expect(r.score).toBe(0);
    }
  });

  it('sends a question with no usable answer key to a teacher instead of marking it', async () => {
    const grader = new MCQGrader();
    const keys: unknown[] = [undefined, null, -1, 1.5, 'b', NaN, 2];
    for (const correctOptionIndex of keys) {
      for (const answer of [undefined, 0, 2, 'b']) {
        const r = await grader.grade({ id: 'q1', options: ['a', 'b'], correctOptionIndex }, answer);
        expect(r.correct).toBe(false);
        expect(r.score).toBe(0);
        expect(r.requiresTeacherReview).toBe(true);
        expect(r.feedback).toMatch(/answer key/i);
      }
    }
  });

  it('marks a blank or invalid answer wrong when the key is valid', async () => {
    const grader = new MCQGrader();
    for (const answer of [undefined, null, '', 1.5, NaN, 'x']) {
      const r = await grader.grade({ id: 'q1', options: ['a', 'b'], correctOptionIndex: 0 }, answer);
      expect(r.correct).toBe(false);
      expect(r.score).toBe(0);
      expect(r.requiresTeacherReview).toBeUndefined();
    }
  });

  it('still accepts the first option as a valid key', async () => {
    const r = await new MCQGrader().grade({ id: 'q1', options: ['a', 'b'], correctOptionIndex: 0 }, 0);
    expect(r).toMatchObject({ correct: true, score: 1 });
  });

  it('does not auto-publish a mark for a keyless question, even with a blank answer', async () => {
    const registry = new GraderRegistry();
    registry.register('mcq', new MCQGrader());
    const result = await runGradingPipeline(
      [{ id: 'q1', type: 'mcq', prompt: 'Synthetic', options: ['a', 'b'] }], {}, registry, 's1');
    expect(result.totalScore).toBe(0);
    expect(canAutoPublish(result)).toBe(false);
  });
});
