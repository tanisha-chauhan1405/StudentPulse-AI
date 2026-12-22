import express from 'express';
import { z } from 'zod';
import Interview from '../models/Interview.js';
import { protect } from '../middleware/auth.js';
import { getRoleById, getCompanyTierById } from '../config/roles.js';
import {
  generateInterviewQuestions,
  evaluateInterviewAnswers,
} from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

const createSchema = z.object({
  focusSkills: z.array(z.string().trim().min(1)).optional(),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional().default('Medium'),
  count: z.coerce.number().int().min(2).max(6).optional().default(4),
});

const submitSchema = z.object({
  answers: z.array(z.string()).min(1),
});

router.get('/', async (req, res, next) => {
  try {
    const interviews = await Interview.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ interviews });
  } catch (err) {
    next(err);
  }
});

router.post('/generate', async (req, res, next) => {
  try {
    const { focusSkills, difficulty, count } = createSchema.parse(req.body);
    const role = getRoleById(req.user.targetRole);
    const companyTier = getCompanyTierById(req.user.companyTier);
    const chosenSkills =
      focusSkills && focusSkills.length > 0
        ? focusSkills
        : role.skills.slice(0, 4).map((s) => s.name);

    const { questions, source } = await generateInterviewQuestions({
      roleTitle: `${role.title} (${companyTier.label})`,
      focusSkills: chosenSkills,
      difficulty,
      count,
      companyFocus: companyTier.focus,
    });

    const interview = await Interview.create({
      user: req.user._id,
      targetRole: role.title,
      focusSkills: chosenSkills,
      difficulty,
      questions,
      source,
      status: 'In Progress',
    });

    res.status(201).json({ interview });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/evaluate', async (req, res, next) => {
  try {
    const { answers } = submitSchema.parse(req.body);
    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) return res.status(404).json({ message: 'Interview session not found.' });

    const withAnswers = interview.questions.map((q, idx) => ({
      prompt: q.prompt,
      skill: q.skill,
      difficulty: q.difficulty,
      answer: String(answers[idx] ?? q.answer ?? '').trim(),
    }));

    const result = await evaluateInterviewAnswers({
      roleTitle: interview.targetRole,
      questions: withAnswers,
    });

    interview.questions = result.questions;
    interview.overallScore = result.overallScore;
    interview.overallFeedback = result.overallFeedback;
    interview.status = 'Evaluated';
    interview.source = result.source;
    await interview.save();

    res.json({ interview });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Interview.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Interview session not found.' });
    res.json({ message: 'Interview deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
