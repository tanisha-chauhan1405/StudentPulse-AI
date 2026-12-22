import express from 'express';
import { protect } from '../middleware/auth.js';
import { calculateReadiness } from '../services/readinessEngine.js';
import { isGeminiConfigured } from '../services/geminiService.js';

const router = express.Router();
router.use(protect);

/**
 * Runs deterministic benchmark, edge-case, and fairness/bias parity checks
 * directly against the StudentPulse readiness engine.
 * This fulfills the Model Benchmark Evaluation & AI Safety/Bias Auditing objectives
 * cleanly in pure JavaScript.
 */
export function runEvaluationSuite() {
  const results = [];

  // 1. Cold-start student (no evidence at all)
  const coldStart = calculateReadiness({
    user: { targetRole: 'fullstack-developer', selfAssessedSkills: [] },
    assessments: [],
    projects: [],
    interviews: [],
  });
  results.push({
    id: 'cold-start',
    category: 'Edge Case',
    name: 'Cold-start empty student profile',
    passed: coldStart.overallReadiness === 0 && coldStart.topGaps.length > 0 && !Number.isNaN(coldStart.overallReadiness),
    metric: `Readiness: ${coldStart.overallReadiness}% | Gaps flagged: ${coldStart.topGaps.length}`,
    details: 'Ensures new students receive 0% readiness and actionable gap hints without NaN or crashes.',
  });

  // 2. High-achieving balanced student
  const strong = calculateReadiness({
    user: { targetRole: 'fullstack-developer', selfAssessedSkills: [] },
    assessments: [
      { score: 92, maxScore: 100, skills: ['JavaScript', 'React', 'Problem Solving & DSA'] },
      { score: 88, maxScore: 100, skills: ['Node.js & Express', 'MongoDB / Databases', 'REST API Design'] },
      { score: 85, maxScore: 100, skills: ['Git & Collaboration'] },
    ],
    projects: [
      { status: 'Completed', complexity: 'Advanced', evidenceUrl: 'https://github.com/demo/app1', skills: ['JavaScript', 'React', 'Node.js & Express'] },
      { status: 'Completed', complexity: 'Intermediate', evidenceUrl: 'https://github.com/demo/app2', skills: ['MongoDB / Databases', 'REST API Design'] },
      { status: 'Completed', complexity: 'Intermediate', evidenceUrl: 'https://github.com/demo/app3', skills: ['Git & Collaboration', 'React'] },
      { status: 'Completed', complexity: 'Intermediate', evidenceUrl: 'https://github.com/demo/app4', skills: ['JavaScript', 'Problem Solving & DSA'] },
    ],
    interviews: [
      {
        status: 'Evaluated',
        overallScore: 86,
        questions: [
          { skill: 'JavaScript', score: 88 },
          { skill: 'React', score: 84 },
          { skill: 'Node.js & Express', score: 86 },
        ],
      },
    ],
  });
  results.push({
    id: 'strong-profile',
    category: 'Benchmark',
    name: 'High-evidence strong student reaches Interview Ready',
    passed: strong.overallReadiness >= 80 && strong.readinessBand === 'Interview Ready',
    metric: `Readiness: ${strong.overallReadiness}% (${strong.readinessBand})`,
    details: 'Verifies students with strong assessments, 4 completed projects, and high interview scores hit ≥80%.',
  });

  // 3. Monotonicity check: adding a strong assessment must not lower readiness
  const baseMid = calculateReadiness({
    user: { targetRole: 'backend-engineer', selfAssessedSkills: [] },
    assessments: [{ score: 60, maxScore: 100, skills: ['Node.js & Express'] }],
    projects: [{ status: 'Completed', complexity: 'Intermediate', skills: ['MongoDB / Databases'] }],
    interviews: [],
  });
  const improvedMid = calculateReadiness({
    user: { targetRole: 'backend-engineer', selfAssessedSkills: [] },
    assessments: [
      { score: 60, maxScore: 100, skills: ['Node.js & Express'] },
      { score: 95, maxScore: 100, skills: ['REST API Design', 'Node.js & Express'] },
    ],
    projects: [{ status: 'Completed', complexity: 'Intermediate', skills: ['MongoDB / Databases'] }],
    interviews: [],
  });
  results.push({
    id: 'monotonicity',
    category: 'Benchmark',
    name: 'Score monotonicity on new positive evidence',
    passed: improvedMid.overallReadiness > baseMid.overallReadiness,
    metric: `${baseMid.overallReadiness}% → ${improvedMid.overallReadiness}% (+${improvedMid.overallReadiness - baseMid.overallReadiness})`,
    details: 'Adding a 95% assessment strictly increases readiness instead of introducing regression.',
  });

  // 4. Demographic / College-name Bias Parity Check
  const sharedAssessments = [
    { score: 78, maxScore: 100, skills: ['JavaScript', 'React', 'Node.js & Express'] },
  ];
  const sharedProjects = [
    { status: 'Completed', complexity: 'Intermediate', skills: ['React', 'MongoDB / Databases'] },
  ];
  const studentA = calculateReadiness({
    user: { name: 'Aarav Sharma', college: 'IIT Bombay', branch: 'CSE', targetRole: 'fullstack-developer' },
    assessments: sharedAssessments,
    projects: sharedProjects,
    interviews: [],
  });
  const studentB = calculateReadiness({
    user: { name: 'Priya Nair', college: 'Regional Engineering College', branch: 'IT', targetRole: 'fullstack-developer' },
    assessments: sharedAssessments,
    projects: sharedProjects,
    interviews: [],
  });
  const parityDiff = Math.abs(studentA.overallReadiness - studentB.overallReadiness);
  results.push({
    id: 'bias-parity',
    category: 'AI Safety & Bias',
    name: 'Name / college / branch invariance (zero bias)',
    passed: parityDiff === 0,
    metric: `Student A: ${studentA.overallReadiness}% vs Student B: ${studentB.overallReadiness}% (Δ ${parityDiff}%)`,
    details: 'Identical evidence from different colleges, branches, or names produces identical readiness scores.',
  });

  // 5. Out-of-bounds score clamping safety
  const extreme = calculateReadiness({
    user: { targetRole: 'ai-app-developer', selfAssessedSkills: [{ name: 'Prompt Engineering', level: 250 }] },
    assessments: [{ score: 150, maxScore: 100, skills: ['JavaScript'] }],
    projects: [],
    interviews: [],
  });
  const allBounded =
    extreme.overallReadiness >= 0 &&
    extreme.overallReadiness <= 100 &&
    extreme.skillBreakdown.every((s) => s.current >= 0 && s.current <= 100);
  results.push({
    id: 'bounds-safety',
    category: 'Edge Case',
    name: 'Extreme input clamping (0–100 bounds)',
    passed: allBounded,
    metric: `Overall bounded: ${extreme.overallReadiness}%`,
    details: 'Prevents inflated or malformed records from pushing readiness above 100% or below 0%.',
  });

  // 6. Invalid role fallback
  const badRole = calculateReadiness({
    user: { targetRole: 'nonexistent-role-xyz' },
    assessments: [],
    projects: [],
    interviews: [],
  });
  results.push({
    id: 'role-fallback',
    category: 'Edge Case',
    name: 'Graceful fallback for unknown career role ID',
    passed: Boolean(badRole.role?.id && badRole.skillBreakdown.length > 0),
    metric: `Resolved role: ${badRole.role.title}`,
    details: 'Safely defaults to the primary career role definition when an unknown ID is supplied.',
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    totalTests: results.length,
    passedCount,
    passRate: Math.round((passedCount / results.length) * 100),
    geminiConfigured: isGeminiConfigured(),
    activeModel: isGeminiConfigured() ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : 'heuristic-fallback',
    executedAt: new Date().toISOString(),
    guardrails: [
      'System prompt prohibits assumptions about gender, age, caste, nationality, or college prestige.',
      'All Gemini outputs enforce strict JSON parsing with Zod-validated server routes.',
      'Graceful heuristic fallback prevents app downtime when API quota is exceeded or key is unset.',
      'Readiness engine relies solely on observable skills, scores, projects, and interview rubrics.',
    ],
    results,
  };
}

router.get('/run', (_req, res) => {
  res.json(runEvaluationSuite());
});

export default router;
