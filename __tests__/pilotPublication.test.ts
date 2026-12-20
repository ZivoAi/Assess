import { GraderRegistry, runGradingPipeline, canAutoPublish } from '../src/grader/core';

describe('Pilot publication policy', () => {
  it('requires teacher approval even for deterministic full marks', async () => {
    const registry = new GraderRegistry();
    registry.register('mcq', { grade: async () => ({ questionId: 'q', correct: true, score: 1, maxScore: 1 }) });
    const result = await runGradingPipeline([{ id: 'q', type: 'mcq', prompt: 'Synthetic' }], { q: 0 }, registry, 'synthetic');
    expect(result.requiresTeacherReview).toBe(true);
    expect(canAutoPublish(result)).toBe(false);
  });
  it('does not auto-publish saved legacy results', () => {
    expect(canAutoPublish({ requiresTeacherReview: false, details: [{ questionId: 'q', correct: true, score: 1, maxScore: 1 }] })).toBe(false);
  });
  it('does not auto-publish empty results', () => {
    expect(canAutoPublish({ details: [] })).toBe(false);
  });
});
