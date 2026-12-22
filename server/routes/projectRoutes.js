import express from 'express';
import { z } from 'zod';
import Project from '../models/Project.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();
router.use(protect);

const projectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  kind: z.enum(['Project', 'Certification', 'Hackathon', 'Internship']).optional().default('Project'),
  description: z.string().trim().max(600).optional().default(''),
  skills: z.array(z.string().trim().min(1)).optional().default([]),
  status: z.enum(['Completed', 'In Progress', 'Planned']).optional().default('Completed'),
  complexity: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional().default('Intermediate'),
  evidenceUrl: z.string().trim().max(300).optional().default(''),
  completedAt: z.string().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const items = await Project.find({ user: req.user._id }).sort({ completedAt: -1, createdAt: -1 });
    res.json({ projects: items });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = projectSchema.parse(req.body);
    const item = await Project.create({
      ...data,
      completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
      user: req.user._id,
    });
    res.status(201).json({ project: item });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const data = projectSchema.parse(req.body);
    const item = await Project.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { ...data, completedAt: data.completedAt ? new Date(data.completedAt) : undefined },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: 'Project not found.' });
    res.json({ project: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Project not found.' });
    res.json({ message: 'Project removed.' });
  } catch (err) {
    next(err);
  }
});

export default router;
