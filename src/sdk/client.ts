import axios from 'axios';
import type { Submission } from '../types.js';

export async function sendSubmission(apiUrl: string, submission: Submission) {
  const res = await axios.post(`${apiUrl}/api/submissions`, submission);
  return res.data;
}
