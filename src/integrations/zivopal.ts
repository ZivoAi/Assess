import express, { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { enqueueGradingJob } from '../worker/queue.js';
import { getAssignment, setAssignment } from '../api/assignments.js';
import { requireCoreServiceKey } from '../middleware/coreServiceAuth.js';
import { canonicalJson, GradingRequestError } from '../grader/task.js';
import { assertAssessmentLanguage } from '../grader/languagePolicy.js';
import { validateMarkingScheme } from '../grader/markingScheme.js';
import { validateAssignment } from '../api/assignmentValidation.js';

export const zivopalRouter = express.Router();

zivopalRouter.post(['/webhook', '/multilingual-webhook'], requireCoreServiceKey, async (req: Request, res: Response, next) => { try {
  const { submissionId, assignmentId, studentId, answers, questions } = req.body;

  if (!submissionId || !assignmentId) {
    return res.status(400).json({ error: 'submissionId and assignmentId are required' });
  }

  // A versioned ingress never silently downgrades to legacy free-form marking.
  // Core is responsible for supplying an immutable, teacher-owned marking scheme.
  const multilingual = req.path.toLowerCase().replace(/\/+$/, '') === '/multilingual-webhook';
  const unavailable = () => res.status(409).json({ error: 'Multilingual marking requires reviewed structured criteria and detailed delivery; teacher review is required.', code: 'MULTILINGUAL_MARKING_UNAVAILABLE' });
  if (multilingual) {
    if (process.env.ZIVO_LANGUAGE_ENABLED !== 'true' ||
        process.env.ASSESS_STRUCTURED_GRADING_ENABLED !== 'true' ||
        process.env.ASSESS_DETAILED_DELIVERY_ENABLED !== 'true' ||
        !Array.isArray(questions) || !questions.length ||
        !validateAssignment({ id: assignmentId, questions }).ok) return unavailable();
    try {
      for (const question of questions) {
        if (question.type !== 'essay' || !['en','sn','nd'].includes(question.language) ||
            typeof question.prompt !== 'string' || !question.prompt.trim()) return unavailable();
        assertAssessmentLanguage(question.type, question);
        validateMarkingScheme(question.markingScheme, question.maxMarks);
      }
    } catch { return unavailable(); }
  } else if (Array.isArray(questions) && questions.some(question =>
      question && typeof question === 'object' && (question.language !== undefined || question.feedbackLanguage !== undefined))) {
    return unavailable();
  }

  // Core owns the assignment. Assess keeps immutable processing snapshots so
  // later edits cannot change an already claimed grade or block new submissions.
  let questionSourceId: string | undefined;
  if (questions && Array.isArray(questions)) {
    questionSourceId = 'source_' + createHash('sha256').update(canonicalJson([assignmentId, questions])).digest('hex');
    const existing = await getAssignment(questionSourceId);
    if (existing && canonicalJson(existing.questions) !== canonicalJson(questions)) {
      throw new GradingRequestError(409, 'ASSIGNMENT_CONFLICT', 'The stored assessment snapshot requires review');
    }
    if (!existing) {
      await setAssignment({ id: questionSourceId, title: assignmentId, questions });
    }
  }

    await enqueueGradingJob(
      {
        id: submissionId,
        assignmentId,
        studentId,
        answers: answers || {},
      },
      undefined,
      questionSourceId,
    );
    return res.status(202).json({ submissionId, status: 'accepted' });
} catch (error) { next(error); } });
