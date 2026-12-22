import express from 'express';
import { z } from 'zod';
import { protect } from '../middleware/auth.js';
import { getAllCuratedResources } from '../config/resources.js';
import { getRoleById, ALL_SKILLS } from '../config/roles.js';
import Assessment from '../models/Assessment.js';
import Project from '../models/Project.js';
import Interview from '../models/Interview.js';
import StudyGuide from '../models/StudyGuide.js';
import DoubtSession from '../models/DoubtSession.js';
import { calculateReadiness } from '../services/readinessEngine.js';
import {
  generateStudyGuide,
  solveDoubt,
  isGeminiConfigured,
} from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

const guideSchema = z.object({
  skill: z.string().trim().min(1).max(80),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional().default('Intermediate'),
});

const doubtSchema = z.object({
  sessionId: z.string().optional(),
  skill: z.string().trim().max(80).optional().default('General'),
  question: z.string().trim().min(3).max(1000),
});

/* ---------------- CURATED RESOURCES ---------------- */

router.get('/resources', async (req, res, next) => {
  try {
    const [assessments, projects, interviews] = await Promise.all([
      Assessment.find({ user: req.user._id }),
      Project.find({ user: req.user._id }),
      Interview.find({ user: req.user._id }),
    ]);
    const readiness = calculateReadiness({ user: req.user, assessments, projects, interviews });
    const prioritySkills = readiness.topGaps.map((g) => g.name);

    const skillFilter = (req.query.skill || '').toString().trim();
    const typeFilter = (req.query.type || '').toString().trim();
    const query = (req.query.q || '').toString().trim().toLowerCase();

    let resources = getAllCuratedResources().map((r) => ({
      ...r,
      isPriorityGap: prioritySkills.includes(r.skill),
    }));

    if (skillFilter && skillFilter !== 'All') {
      resources = resources.filter((r) => r.skill.toLowerCase() === skillFilter.toLowerCase());
    }
    if (typeFilter && typeFilter !== 'All') {
      resources = resources.filter((r) => r.type.toLowerCase() === typeFilter.toLowerCase());
    }
    if (query) {
      resources = resources.filter(
        (r) =>
          r.title.toLowerCase().includes(query) ||
          r.description.toLowerCase().includes(query) ||
          r.skill.toLowerCase().includes(query) ||
          r.provider.toLowerCase().includes(query)
      );
    }

    // Bubble priority skill gaps to the top
    resources.sort((a, b) => Number(b.isPriorityGap) - Number(a.isPriorityGap));

    res.json({
      resources,
      prioritySkills,
      skills: ALL_SKILLS,
      geminiEnabled: isGeminiConfigured(),
    });
  } catch (err) {
    next(err);
  }
});

/* ---------------- AI STUDY GUIDES ---------------- */

router.get('/guides', async (req, res, next) => {
  try {
    const guides = await StudyGuide.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json({ guides });
  } catch (err) {
    next(err);
  }
});

router.post('/guides/generate', async (req, res, next) => {
  try {
    const { skill, level } = guideSchema.parse(req.body);
    const role = getRoleById(req.user.targetRole);
    const [assessments, projects, interviews] = await Promise.all([
      Assessment.find({ user: req.user._id }),
      Project.find({ user: req.user._id }),
      Interview.find({ user: req.user._id }),
    ]);
    const readiness = calculateReadiness({ user: req.user, assessments, projects, interviews });
    const skillInfo = readiness.skillBreakdown.find(
      (s) => s.name.toLowerCase() === skill.toLowerCase()
    );

    const generated = await generateStudyGuide({
      skill,
      level,
      targetRole: role.title,
      gap: skillInfo?.gap ?? 0,
    });

    const guide = await StudyGuide.create({
      user: req.user._id,
      skill,
      level,
      ...generated,
    });

    res.status(201).json({ guide });
  } catch (err) {
    next(err);
  }
});

router.delete('/guides/:id', async (req, res, next) => {
  try {
    const deleted = await StudyGuide.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Study guide not found.' });
    res.json({ message: 'Study guide deleted.' });
  } catch (err) {
    next(err);
  }
});

/* ---------------- AI DOUBT SOLVER ---------------- */

router.get('/doubts', async (req, res, next) => {
  try {
    const sessions = await DoubtSession.find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(20);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

router.post('/doubts/ask', async (req, res, next) => {
  try {
    const { sessionId, skill, question } = doubtSchema.parse(req.body);
    const role = getRoleById(req.user.targetRole);

    let session = null;
    if (sessionId) {
      session = await DoubtSession.findOne({ _id: sessionId, user: req.user._id });
    }

    if (!session) {
      session = new DoubtSession({
        user: req.user._id,
        skill: skill || 'General',
        title: question.length > 56 ? `${question.slice(0, 54)}…` : question,
        messages: [],
      });
    }

    const answer = await solveDoubt({
      question,
      skill: skill || session.skill || 'General',
      targetRole: role.title,
      history: session.messages,
    });

    session.messages.push({ role: 'user', content: question });
    session.messages.push({
      role: 'assistant',
      content: answer.content,
      codeSnippet: answer.codeSnippet,
      followUpQuestions: answer.followUpQuestions,
      source: answer.source,
    });
    await session.save();

    res.json({ session });
  } catch (err) {
    next(err);
  }
});

router.delete('/doubts/:id', async (req, res, next) => {
  try {
    const deleted = await DoubtSession.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Conversation not found.' });
    res.json({ message: 'Conversation deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
