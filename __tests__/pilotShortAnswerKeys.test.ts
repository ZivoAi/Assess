import { ShortAnswerGrader } from '../src/graders/shortAnswer';
import { ShortAnswerEmbeddingGrader } from '../src/graders/shortAnswerEmbedding';
import { getEmbedding } from '../src/llm/embeddings';
import { getEmbedding as legacyEmbedding } from '../src/embeddings/openai';

jest.mock('../src/llm/embeddings');
jest.mock('../src/embeddings/openai');

describe('Short answer marking key integrity', () => {
  beforeEach(() => jest.clearAllMocks());
  it.each([undefined, '', '   ', 42, null])('rejects invalid key %p without AI calls', async modelAnswer => {
    const question = { id: 'q', rubric: { modelAnswer } };
    for (const grader of [new ShortAnswerGrader(), new ShortAnswerGrader(0.6, true), new ShortAnswerEmbeddingGrader()]) {
      await expect(grader.grade(question, 'Synthetic')).rejects.toThrow(/no mark confirmed/);
    }
    expect(getEmbedding).not.toHaveBeenCalled();
    expect(legacyEmbedding).not.toHaveBeenCalled();
  });
});
