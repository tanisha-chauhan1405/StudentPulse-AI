import express from 'express';
import { z } from 'zod';
import { protect } from '../middleware/auth.js';
import { ALL_SKILLS, getRoleById } from '../config/roles.js';
import ExamSession from '../models/ExamSession.js';
import Assessment from '../models/Assessment.js';
import { generateExamQuestions } from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

const generateSchema = z.object({
  skill: z.string().trim().min(1).max(80),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional().default('Medium'),
  count: z.coerce.number().int().min(3).max(10).optional().default(5),
});

const submitSchema = z.object({
  answers: z.array(z.number().int().min(0).max(3)).min(1),
});

router.get('/history', async (req, res, next) => {
  try {
    const exams = await ExamSession.find({
      user: req.user._id,
      status: 'Completed',
    })
      .sort({ createdAt: -1 })
      .limit(25);

    // Group per-skill improvement
    const bySkill = new Map();
    // Iterate oldest -> newest to track progression
    for (const exam of [...exams].reverse()) {
      if (!bySkill.has(exam.skill)) {
        bySkill.set(exam.skill, {
          skill: exam.skill,
          attempts: 0,
          firstScore: exam.percentage,
          latestScore: exam.percentage,
          bestScore: exam.percentage,
        });
      }
      const stat = bySkill.get(exam.skill);
      stat.attempts += 1;
      stat.latestScore = exam.percentage;
      stat.bestScore = Math.max(stat.bestScore, exam.percentage);
    }

    const skillProgress = Array.from(bySkill.values()).map((s) => ({
      ...s,
      netImprovement: s.latestScore - s.firstScore,
    }));

    res.json({
      exams,
      skillProgress,
      skills: ALL_SKILLS,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/generate', async (req, res, next) => {
  try {
    const { skill, difficulty, count } = generateSchema.parse(req.body);
    const role = getRoleById(req.user.targetRole);

    const { questions, source } = await generateExamQuestions({
      skill,
      difficulty,
      count,
      targetRole: role.title,
    });

    const exam = await ExamSession.create({
      user: req.user._id,
      skill,
      difficulty,
      questions,
      maxScore: questions.length,
      status: 'In Progress',
      source,
    });

    // Return questions without revealing correctIndex while In Progress
    res.status(201).json({
      exam: {
        _id: exam._id,
        skill: exam.skill,
        difficulty: exam.difficulty,
        status: exam.status,
        source: exam.source,
        maxScore: exam.maxScore,
        createdAt: exam.createdAt,
        questions: exam.questions.map((q) => ({
          prompt: q.prompt,
          options: q.options,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/submit', async (req, res, next) => {
  try {
    const { answers } = submitSchema.parse(req.body);
    const exam = await ExamSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!exam) return res.status(404).json({ message: 'Exam session not found.' });
    if (exam.status === 'Completed') {
      return res.json({ exam });
    }

    let score = 0;
    const gradedQuestions = exam.questions.map((q, idx) => {
      const selected = typeof answers[idx] === 'number' ? answers[idx] : null;
      if (selected === q.correctIndex) score += 1;
      return {
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        selectedIndex: selected,
      };
    });

    const maxScore = gradedQuestions.length;
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

    // Compare against the most recent completed exam or assessment for this skill
    const prevExam = await ExamSession.findOne({
      user: req.user._id,
      skill: exam.skill,
      status: 'Completed',
      _id: { $ne: exam._id },
    }).sort({ createdAt: -1 });

    let previousPercentage = prevExam ? prevExam.percentage : null;
    if (previousPercentage === null) {
      const prevAssessment = await Assessment.findOne({
        user: req.user._id,
        skills: exam.skill,
      }).sort({ date: -1 });
      if (prevAssessment && prevAssessment.maxScore > 0) {
        previousPercentage = Math.round((prevAssessment.score / prevAssessment.maxScore) * 100);
      }
    }

    const improvementDelta =
      previousPercentage !== null ? percentage - previousPercentage : null;

    exam.questions = gradedQuestions;
    exam.score = score;
    exam.maxScore = maxScore;
    exam.percentage = percentage;
    exam.previousPercentage = previousPercentage;
    exam.improvementDelta = improvementDelta;
    exam.status = 'Completed';
    await exam.save();

    // Sync to Assessment so readinessEngine & Dashboard reflect the new exam immediately
    await Assessment.create({
      user: req.user._id,
      title: `${exam.skill} (${exam.difficulty}) Exam`,
      type: 'Quiz',
      score: percentage,
      maxScore: 100,
      skills: [exam.skill],
      date: new Date(),
      notes: `Scored ${score}/${maxScore} (${percentage}%)${
        improvementDelta !== null
          ? ` · ${improvementDelta >= 0 ? '+' : ''}${improvementDelta}% vs previous`
          : ''
      }`,
    });

    res.json({ exam });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await ExamSession.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Exam session not found.' });
    res.json({ message: 'Exam removed.' });
  } catch (err) {
    next(err);
  }
});

export default router;
