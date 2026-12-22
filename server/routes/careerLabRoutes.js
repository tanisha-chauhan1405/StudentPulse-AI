import express from 'express';
import { z } from 'zod';
import { protect } from '../middleware/auth.js';
import { getRoleById, getCompanyTierById } from '../config/roles.js';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import CodeReview from '../models/CodeReview.js';
import { analyzeResume, reviewCode } from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

const resumeSchema = z.object({
  resumeText: z.string().trim().min(30, 'Please paste at least 30 characters of resume content.').max(12000),
  targetRole: z.string().optional(),
  companyTier: z.enum(['startup', 'product', 'service']).optional(),
});

const codeSchema = z.object({
  code: z.string().trim().min(10, 'Please paste at least 10 characters of code.').max(12000),
  language: z.string().trim().max(40).optional().default('JavaScript'),
  focus: z.string().trim().max(80).optional().default('Bug Check & Refactor'),
});

/* ---------------- RESUME ANALYZER ---------------- */

router.get('/resumes', async (req, res, next) => {
  try {
    const resumes = await ResumeAnalysis.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(15);
    res.json({ resumes });
  } catch (err) {
    next(err);
  }
});

router.post('/resumes/analyze', async (req, res, next) => {
  try {
    const { resumeText, targetRole, companyTier } = resumeSchema.parse(req.body);
    const role = getRoleById(targetRole || req.user.targetRole);
    const tier = getCompanyTierById(companyTier || req.user.companyTier);

    const result = await analyzeResume({
      resumeText,
      targetRole: role.title,
      companyTier: tier.label,
      requiredSkills: role.skills.map((s) => s.name),
    });

    const saved = await ResumeAnalysis.create({
      user: req.user._id,
      targetRole: role.title,
      companyTier: tier.id,
      resumeSnippet: resumeText.slice(0, 600),
      ...result,
    });

    res.status(201).json({ analysis: saved });
  } catch (err) {
    next(err);
  }
});

router.delete('/resumes/:id', async (req, res, next) => {
  try {
    const deleted = await ResumeAnalysis.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Resume analysis not found.' });
    res.json({ message: 'Analysis deleted.' });
  } catch (err) {
    next(err);
  }
});

/* ---------------- CODE REVIEW LAB ---------------- */

router.get('/code-reviews', async (req, res, next) => {
  try {
    const reviews = await CodeReview.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(15);
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

router.post('/code-reviews/analyze', async (req, res, next) => {
  try {
    const { code, language, focus } = codeSchema.parse(req.body);
    const result = await reviewCode({ code, language, focus });

    const saved = await CodeReview.create({
      user: req.user._id,
      language,
      focus,
      originalCode: code,
      ...result,
    });

    res.status(201).json({ review: saved });
  } catch (err) {
    next(err);
  }
});

router.delete('/code-reviews/:id', async (req, res, next) => {
  try {
    const deleted = await CodeReview.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Code review not found.' });
    res.json({ message: 'Code review deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
