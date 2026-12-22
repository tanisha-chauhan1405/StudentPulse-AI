import express from 'express';
import Assessment from '../models/Assessment.js';
import Project from '../models/Project.js';
import Interview from '../models/Interview.js';
import ActionPlan from '../models/ActionPlan.js';
import { protect } from '../middleware/auth.js';
import { calculateReadiness } from '../services/readinessEngine.js';
import { generateReadinessInsight, isGeminiConfigured } from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

async function loadStudentEvidence(userId) {
  const [assessments, projects, interviews, activePlan] = await Promise.all([
    Assessment.find({ user: userId }).sort({ date: -1 }),
    Project.find({ user: userId }).sort({ completedAt: -1 }),
    Interview.find({ user: userId }).sort({ createdAt: -1 }),
    ActionPlan.findOne({ user: userId, isActive: true }).sort({ createdAt: -1 }),
  ]);
  return { assessments, projects, interviews, activePlan };
}

router.get('/', async (req, res, next) => {
  try {
    const { assessments, projects, interviews, activePlan } = await loadStudentEvidence(req.user._id);
    const readiness = calculateReadiness({
      user: req.user,
      assessments,
      projects,
      interviews,
    });

    // Compute plan progress summary if an active plan exists
    let planProgress = null;
    if (activePlan) {
      const allTasks = activePlan.weeks.flatMap((w) => w.tasks);
      const completed = allTasks.filter((t) => t.completed).length;
      planProgress = {
        id: activePlan._id,
        title: activePlan.title,
        totalTasks: allTasks.length,
        completedTasks: completed,
        percent: allTasks.length ? Math.round((completed / allTasks.length) * 100) : 0,
      };
    }

    // Recent trend from exams/assessments (oldest to newest, up to 10)
    const examTrend = [...assessments]
      .slice(0, 10)
      .reverse()
      .map((a) => ({
        title: a.title.length > 18 ? `${a.title.slice(0, 16)}…` : a.title,
        percentage: a.maxScore > 0 ? Math.round((a.score / a.maxScore) * 100) : 0,
        date: a.date,
      }));

    const latestPct = examTrend.length ? examTrend[examTrend.length - 1].percentage : null;
    const prevPct = examTrend.length > 1 ? examTrend[examTrend.length - 2].percentage : null;
    const avgPct = examTrend.length
      ? Math.round(examTrend.reduce((sum, e) => sum + e.percentage, 0) / examTrend.length)
      : 0;

    res.json({
      readiness,
      insight: req.user.cachedInsight?.summary ? req.user.cachedInsight : null,
      planProgress,
      examTrend,
      examStats: {
        totalExams: assessments.length,
        averageScore: avgPct,
        latestScore: latestPct,
        improvementDelta: latestPct !== null && prevPct !== null ? latestPct - prevPct : null,
      },
      geminiEnabled: isGeminiConfigured(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/insight', async (req, res, next) => {
  try {
    const { assessments, projects, interviews } = await loadStudentEvidence(req.user._id);
    const readiness = calculateReadiness({
      user: req.user,
      assessments,
      projects,
      interviews,
    });

    const insight = await generateReadinessInsight({ user: req.user, readiness });
    req.user.cachedInsight = insight;
    await req.user.save();

    res.json({ insight, readiness });
  } catch (err) {
    next(err);
  }
});

export default router;
