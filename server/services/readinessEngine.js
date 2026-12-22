import { getRoleById, getCompanyTierById } from '../config/roles.js';

const COMPLEXITY_SCORE = {
  Beginner: 60,
  Intermediate: 78,
  Advanced: 92,
};

const STATUS_MULTIPLIER = {
  Completed: 1,
  'In Progress': 0.65,
  Planned: 0.25,
};

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeSkill(name = '') {
  return name.trim().toLowerCase();
}

function average(nums) {
  if (!nums.length) return null;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
}

/**
 * Computes an evidence-driven student readiness report purely from MongoDB records.
 * Combines:
 *   - Assessments (quizzes, exams, coding tests)      -> weight 0.45
 *   - Practical Evidence (projects, certs, hackathons) -> weight 0.30
 *   - Mock Interview Performance                       -> weight 0.15
 *   - Self-Assessed Baseline                           -> weight 0.10
 * When a signal has no evidence for a skill, weights are re-normalized across available signals.
 */
export function calculateReadiness({ user, assessments = [], projects = [], interviews = [] }) {
  const role = getRoleById(user?.targetRole);
  const companyTier = getCompanyTierById(user?.companyTier);

  // Build evidence buckets per normalized skill name
  const skillBuckets = new Map();
  const ensureBucket = (skillName) => {
    const key = normalizeSkill(skillName);
    if (!skillBuckets.has(key)) {
      skillBuckets.set(key, {
        assessmentScores: [],
        projectScores: [],
        interviewScores: [],
        selfScore: null,
        evidenceCount: 0,
      });
    }
    return skillBuckets.get(key);
  };

  for (const s of user?.selfAssessedSkills || []) {
    if (!s?.name) continue;
    const bucket = ensureBucket(s.name);
    bucket.selfScore = clamp(s.level);
  }

  for (const a of assessments) {
    const pct = a.maxScore > 0 ? clamp((a.score / a.maxScore) * 100) : 0;
    for (const skill of a.skills || []) {
      const bucket = ensureBucket(skill);
      bucket.assessmentScores.push(pct);
      bucket.evidenceCount += 1;
    }
  }

  for (const p of projects) {
    const base = COMPLEXITY_SCORE[p.complexity] ?? 75;
    const mult = STATUS_MULTIPLIER[p.status] ?? 0.6;
    const bonus = p.evidenceUrl ? 6 : 0;
    const score = clamp(base * mult + bonus);
    for (const skill of p.skills || []) {
      const bucket = ensureBucket(skill);
      bucket.projectScores.push(score);
      bucket.evidenceCount += 1;
    }
  }

  for (const iv of interviews) {
    if (iv.status !== 'Evaluated') continue;
    for (const q of iv.questions || []) {
      if (typeof q.score === 'number' && q.skill) {
        const bucket = ensureBucket(q.skill);
        bucket.interviewScores.push(clamp(q.score));
        bucket.evidenceCount += 1;
      }
    }
  }

  // Evaluate each required skill for the target role
  const skillBreakdown = role.skills.map((reqSkill) => {
    const key = normalizeSkill(reqSkill.name);
    const bucket = skillBuckets.get(key) || {
      assessmentScores: [],
      projectScores: [],
      interviewScores: [],
      selfScore: null,
      evidenceCount: 0,
    };

    const assessmentAvg = average(bucket.assessmentScores);
    // Multiple practical projects slightly boost demonstrated mastery (up to +8)
    const projectAvgRaw = average(bucket.projectScores);
    const projectAvg =
      projectAvgRaw !== null
        ? clamp(projectAvgRaw + Math.min(8, Math.max(0, bucket.projectScores.length - 1) * 4))
        : null;
    const interviewAvg = average(bucket.interviewScores);
    const selfScore = bucket.selfScore;

    const components = [
      { value: assessmentAvg, weight: 0.45 },
      { value: projectAvg, weight: 0.3 },
      { value: interviewAvg, weight: 0.15 },
      { value: selfScore, weight: 0.1 },
    ].filter((c) => c.value !== null);

    let current = 0;
    let confidence = 'None';
    if (components.length > 0) {
      const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
      current = clamp(components.reduce((sum, c) => sum + c.value * c.weight, 0) / totalWeight);
      if (bucket.evidenceCount >= 3) confidence = 'High';
      else if (bucket.evidenceCount >= 1) confidence = 'Medium';
      else confidence = 'Self-reported';
    }

    const effectiveTarget = clamp(reqSkill.target + companyTier.barOffset, 50, 98);
    const gap = Math.max(0, effectiveTarget - current);
    const priorityScore = Math.round(gap * reqSkill.weight * 100) / 10;

    let status = 'Ready';
    if (gap >= 30) status = 'Critical Gap';
    else if (gap >= 15) status = 'Needs Work';
    else if (gap > 0) status = 'Almost There';

    return {
      name: reqSkill.name,
      category: reqSkill.category,
      target: effectiveTarget,
      weight: reqSkill.weight,
      current,
      gap,
      priorityScore,
      status,
      confidence,
      evidenceCount: bucket.evidenceCount,
      signals: {
        assessment: assessmentAvg !== null ? Math.round(assessmentAvg) : null,
        project: projectAvg !== null ? Math.round(projectAvg) : null,
        interview: interviewAvg !== null ? Math.round(interviewAvg) : null,
        self: selfScore,
      },
    };
  });

  // Overall pillar scores
  const allAssessmentPcts = assessments.map((a) =>
    a.maxScore > 0 ? clamp((a.score / a.maxScore) * 100) : 0
  );
  const completedProjects = projects.filter((p) => p.status === 'Completed');
  const evaluatedInterviews = interviews.filter(
    (iv) => iv.status === 'Evaluated' && typeof iv.overallScore === 'number'
  );

  const skillMasteryScore = clamp(
    skillBreakdown.reduce((sum, s) => sum + Math.min(100, (s.current / s.target) * 100) * s.weight, 0)
  );
  const academicScore = allAssessmentPcts.length ? clamp(average(allAssessmentPcts)) : 0;
  const projectReadinessScore = clamp(
    Math.min(100, completedProjects.length * 22 + (projects.length - completedProjects.length) * 10)
  );
  const interviewReadinessScore = evaluatedInterviews.length
    ? clamp(average(evaluatedInterviews.map((iv) => iv.overallScore)))
    : 0;

  const overallReadiness = clamp(
    skillMasteryScore * 0.45 +
      academicScore * 0.25 +
      projectReadinessScore * 0.15 +
      interviewReadinessScore * 0.15
  );

  const readinessBand =
    overallReadiness >= 80
      ? 'Interview Ready'
      : overallReadiness >= 60
      ? 'Developing Strong'
      : overallReadiness >= 40
      ? 'Building Foundation'
      : 'Early Stage';

  const topGaps = [...skillBreakdown]
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 4);

  const topStrengths = [...skillBreakdown]
    .filter((s) => s.current >= 60)
    .sort((a, b) => b.current - a.current)
    .slice(0, 3);

  return {
    role: {
      id: role.id,
      title: role.title,
      description: role.description,
    },
    companyTier,
    overallReadiness,
    readinessBand,
    pillars: {
      skills: skillMasteryScore,
      academics: academicScore,
      projects: projectReadinessScore,
      interviews: interviewReadinessScore,
    },
    counts: {
      assessments: assessments.length,
      projects: projects.length,
      completedProjects: completedProjects.length,
      interviews: interviews.length,
      evaluatedInterviews: evaluatedInterviews.length,
    },
    skillBreakdown,
    topGaps,
    topStrengths,
    computedAt: new Date().toISOString(),
  };
}
