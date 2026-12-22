import express from 'express';
import { z } from 'zod';
import Assessment from '../models/Assessment.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();
router.use(protect);

const assessmentSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    type: z.enum(['Exam', 'Quiz', 'Coding Test', 'Lab', 'Assignment']).optional().default('Quiz'),
    score: z.coerce.number().min(0),
    maxScore: z.coerce.number().min(1).default(100),
    skills: z.array(z.string().trim().min(1)).optional().default([]),
    date: z.string().optional(),
    notes: z.string().trim().max(400).optional().default(''),
  })
  .refine((data) => data.score <= data.maxScore, {
    message: 'Score cannot exceed maxScore.',
    path: ['score'],
  });

router.get('/', async (req, res, next) => {
  try {
    const items = await Assessment.find({ user: req.user._id }).sort({ date: -1, createdAt: -1 });
    res.json({ assessments: items });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = assessmentSchema.parse(req.body);
    const item = await Assessment.create({
      ...data,
      date: data.date ? new Date(data.date) : new Date(),
      user: req.user._id,
    });
    res.status(201).json({ assessment: item });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const data = assessmentSchema.parse(req.body);
    const item = await Assessment.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { ...data, date: data.date ? new Date(data.date) : undefined },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: 'Assessment not found.' });
    res.json({ assessment: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Assessment.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Assessment not found.' });
    res.json({ message: 'Assessment removed.' });
  } catch (err) {
    next(err);
  }
});

export default router;
