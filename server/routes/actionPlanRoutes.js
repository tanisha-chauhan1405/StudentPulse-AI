import express from 'express';
import { z } from 'zod';
import ActionPlan from '../models/ActionPlan.js';
import Assessment from '../models/Assessment.js';
import Project from '../models/Project.js';
import Interview from '../models/Interview.js';
import { protect } from '../middleware/auth.js';
import { calculateReadiness } from '../services/readinessEngine.js';
import { generateActionPlan } from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

const generateSchema = z.object({
  hoursPerWeek: z.coerce.number().min(2).max(40).optional().default(8),
});

router.get('/', async (req, res, next) => {
  try {
    const plans = await ActionPlan.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
    const activePlan = plans.find((p) => p.isActive) || plans[0] || null;
    res.json({ activePlan, history: plans });
  } catch (err) {
    next(err);
  }
});

router.post('/generate', async (req, res, next) => {
  try {
    const { hoursPerWeek } = generateSchema.parse(req.body);
    const [assessments, projects, interviews] = await Promise.all([
      Assessment.find({ user: req.user._id }),
      Project.find({ user: req.user._id }),
      Interview.find({ user: req.user._id }),
    ]);

    const readiness = calculateReadiness({
      user: req.user,
      assessments,
      projects,
      interviews,
    });

    const generated = await generateActionPlan({
      user: req.user,
      readiness,
      hoursPerWeek,
    });

    await ActionPlan.updateMany({ user: req.user._id, isActive: true }, { isActive: false });
    const plan = await ActionPlan.create({
      user: req.user._id,
      targetRole: readiness.role.title,
      title: generated.title,
      summary: generated.summary,
      weeks: generated.weeks,
      source: generated.source,
      isActive: true,
    });

    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

router.patch('/:planId/tasks/:taskId', async (req, res, next) => {
  try {
    const plan = await ActionPlan.findOne({ _id: req.params.planId, user: req.user._id });
    if (!plan) return res.status(404).json({ message: 'Action plan not found.' });

    let found = null;
    for (const week of plan.weeks) {
      const task = week.tasks.id(req.params.taskId);
      if (task) {
        task.completed =
          typeof req.body.completed === 'boolean' ? req.body.completed : !task.completed;
        found = task;
        break;
      }
    }

    if (!found) return res.status(404).json({ message: 'Task not found.' });
    await plan.save();
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

export default router;
