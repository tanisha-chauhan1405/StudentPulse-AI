import express from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { ALL_SKILLS, CAREER_ROLES, COMPANY_TIERS } from '../config/roles.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
  college: z.string().trim().max(120).optional().default(''),
  branch: z.string().trim().max(80).optional().default('Computer Science'),
  semester: z.coerce.number().int().min(1).max(10).optional().default(4),
  targetRole: z.string().optional().default('fullstack-developer'),
  careerGoal: z.string().trim().max(300).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  college: z.string().trim().max(120).optional(),
  branch: z.string().trim().max(80).optional(),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  targetRole: z.string().optional(),
  companyTier: z.enum(['startup', 'product', 'service']).optional(),
  careerGoal: z.string().trim().max(300).optional(),
  selfAssessedSkills: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        level: z.coerce.number().min(0).max(100),
      })
    )
    .optional(),
});

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    college: user.college,
    branch: user.branch,
    semester: user.semester,
    targetRole: user.targetRole,
    companyTier: user.companyTier || 'product',
    careerGoal: user.careerGoal,
    selfAssessedSkills: user.selfAssessedSkills,
    cachedInsight: user.cachedInsight,
    createdAt: user.createdAt,
  };
}

router.get('/catalog', (_req, res) => {
  res.json({ roles: CAREER_ROLES, skills: ALL_SKILLS, companyTiers: COMPANY_TIERS });
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const validRole = CAREER_ROLES.some((r) => r.id === data.targetRole)
      ? data.targetRole
      : CAREER_ROLES[0].id;

    const user = await User.create({
      ...data,
      email: data.email.toLowerCase(),
      targetRole: validRole,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(data.password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user._id);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', protect, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

router.put('/profile', protect, async (req, res, next) => {
  try {
    const updates = profileUpdateSchema.parse(req.body);
    if (updates.targetRole && !CAREER_ROLES.some((r) => r.id === updates.targetRole)) {
      return res.status(400).json({ message: 'Invalid target role selected.' });
    }

    Object.assign(req.user, updates);
    await req.user.save();
    res.json({ user: sanitizeUser(req.user) });
  } catch (err) {
    next(err);
  }
});

export default router;
