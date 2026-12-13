import { postGradeCallback } from '../src/integrations/gradeCallback';

jest.mock('../src/config', () => ({
  ZIVOPAL_CORE_URL: 'https://core.test',
  ZIVOPAL_SERVICE_KEY: 'synthetic-key',
}));

const body = { gradingContract: 'assessment-result-v1', submissionId: 'synthetic', published: false };
const ack = { gradingContract: 'assessment-result-v1', submissionId: 'synthetic', accepted: true, published: false };
const originalFetch = global.fetch;

describe('Pilot grade delivery', () => {
  afterEach(() => { global.fetch = originalFetch; });
  it('accepts explicit provisional acknowledgement', async () => {
    const fetcher = jest.fn().mockResolvedValue({ ok: true, json: async () => ack });
    global.fetch = fetcher;
    await postGradeCallback(body);
    expect(fetcher).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ redirect: 'error', headers: expect.objectContaining({ 'X-Service-Key': 'synthetic-key' }) }));
  });
  it.each([{}, { ...ack, published: true }, { ...ack, submissionId: 'other' }, { ...ack, accepted: false }])('rejects invalid acknowledgement %p', async value => {
    const fetcher = jest.fn().mockResolvedValue({ ok: true, json: async () => value });
    global.fetch = fetcher;
    await expect(postGradeCallback(body, { wait: async () => { throw new Error('Unexpected retry'); } })).rejects.toThrow(/saved result requires attention/);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('preserves legacy callback compatibility', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
    await expect(postGradeCallback({ submissionId: 'synthetic', published: false })).resolves.toBeUndefined();
  });
});
