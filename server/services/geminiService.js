import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/**
 * Safely parses JSON returned by Gemini (strips markdown fences if present).
 */
function parseJsonResponse(text) {
  if (!text) return null;
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Calls Gemini with a structured JSON prompt and returns parsed output.
 * Throws if API is unconfigured or fails so callers can fall back cleanly.
 */
async function callGeminiJson(prompt, systemInstruction) {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.4,
      responseMimeType: 'application/json',
    },
  });

  const text = response.text;
  const parsed = parseJsonResponse(text);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure received from Gemini');
  }
  return parsed;
}

const SYSTEM_GUARDRAIL =
  'You are Pathfinder, a fair, unbiased, constructive academic and career readiness coach for college students. ' +
  'Base all advice strictly on observable evidence (scores, projects, interview responses, career goals). ' +
  'Never assume or reference gender, caste, nationality, age, socioeconomic status, or college prestige. ' +
  'Always return valid JSON matching the requested schema with zero markdown wrappers.';

/* -------------------- 1. READINESS INSIGHT -------------------- */

export async function generateReadinessInsight({ user, readiness }) {
  const payload = {
    semester: user.semester,
    branch: user.branch,
    targetRole: readiness.role.title,
    overallReadiness: readiness.overallReadiness,
    pillars: readiness.pillars,
    topStrengths: readiness.topStrengths.map((s) => ({ name: s.name, current: s.current })),
    topGaps: readiness.topGaps.map((s) => ({ name: s.name, current: s.current, target: s.target, gap: s.gap })),
  };

  try {
    const data = await callGeminiJson(
      `Analyze this student readiness snapshot and return JSON with this exact shape:
{
  "summary": "2-3 concise, encouraging sentences explaining their readiness clearly using their numbers",
  "topStrengths": ["short strength bullet 1", "short strength bullet 2"],
  "priorityGaps": ["short actionable gap bullet 1", "short actionable gap bullet 2", "short actionable gap bullet 3"]
}

Data:
${JSON.stringify(payload, null, 2)}`,
      SYSTEM_GUARDRAIL
    );

    return {
      summary: String(data.summary || ''),
      topStrengths: Array.isArray(data.topStrengths) ? data.topStrengths.slice(0, 3) : [],
      priorityGaps: Array.isArray(data.priorityGaps) ? data.priorityGaps.slice(0, 4) : [],
      source: 'gemini',
      updatedAt: new Date(),
    };
  } catch (err) {
    console.warn('[Gemini Insight Fallback]', err.message);
    return buildFallbackInsight(readiness);
  }
}

function buildFallbackInsight(readiness) {
  const gapNames = readiness.topGaps.map((g) => g.name);
  const strengthNames = readiness.topStrengths.map((s) => s.name);

  return {
    summary: `Your current readiness for ${readiness.role.title} is ${readiness.overallReadiness}% (${readiness.readinessBand}). ` +
      (strengthNames.length
        ? `You show solid momentum in ${strengthNames.slice(0, 2).join(' and ')}, `
        : 'Logging more assessments and projects will boost your evidence confidence, ') +
      (gapNames.length
        ? `and focusing next on ${gapNames.slice(0, 2).join(' and ')} will yield the highest score gain.`
        : 'and completing mock interviews will help validate your readiness.'),
    topStrengths: readiness.topStrengths.length
      ? readiness.topStrengths.map((s) => `${s.name}: ${s.current}% mastery (${s.confidence} evidence)`)
      : ['Add assessments or completed projects to unlock verified strengths.'],
    priorityGaps: readiness.topGaps.length
      ? readiness.topGaps.map((g) => `Close ${g.gap}-pt gap in ${g.name} (currently ${g.current}% vs ${g.target}% target).`)
      : ['Practice timed mock interviews to keep all target skills sharp.'],
    source: 'heuristic-fallback',
    updatedAt: new Date(),
  };
}

/* -------------------- 2. PERSONALIZED 4-WEEK ACTION PLAN -------------------- */

export async function generateActionPlan({ user, readiness, hoursPerWeek = 8 }) {
  const gaps = readiness.topGaps.length
    ? readiness.topGaps
    : readiness.skillBreakdown.slice(0, 3);

  try {
    const data = await callGeminiJson(
      `Create a practical 4-week personalized improvement roadmap for a college student targeting "${readiness.role.title}" with ~${hoursPerWeek} study hours/week.
Current readiness: ${readiness.overallReadiness}%.
Priority skill gaps: ${JSON.stringify(gaps.map((g) => ({ name: g.name, current: g.current, target: g.target, gap: g.gap })))}
Completed projects: ${readiness.counts.completedProjects}. Evaluated interviews: ${readiness.counts.evaluatedInterviews}.

Return JSON with this exact shape:
{
  "title": "Short plan title",
  "summary": "2-sentence overview of how the 4 weeks close the gaps",
  "weeks": [
    {
      "weekNumber": 1,
      "theme": "Short week theme",
      "goal": "Concrete measurable outcome",
      "tasks": [
        {
          "title": "Actionable task title",
          "skill": "Skill name from the gaps list",
          "category": "Learn | Build | Practice | Interview",
          "estimatedHours": 2,
          "resourceHint": "Free documentation/practice recommendation"
        }
      ]
    }
  ]
}
Include exactly 4 weeks and 3 tasks per week.`,
      SYSTEM_GUARDRAIL
    );

    const weeks = Array.isArray(data.weeks)
      ? data.weeks.slice(0, 4).map((w, idx) => ({
          weekNumber: Number(w.weekNumber) || idx + 1,
          theme: String(w.theme || `Week ${idx + 1}`),
          goal: String(w.goal || ''),
          tasks: Array.isArray(w.tasks)
            ? w.tasks.slice(0, 4).map((t) => ({
                title: String(t.title || 'Practice core concept'),
                skill: String(t.skill || 'General'),
                category: ['Learn', 'Build', 'Practice', 'Interview'].includes(t.category)
                  ? t.category
                  : 'Practice',
                estimatedHours: Math.max(0.5, Math.min(20, Number(t.estimatedHours) || 2)),
                resourceHint: String(t.resourceHint || ''),
                completed: false,
              }))
            : [],
        }))
      : [];

    if (!weeks.length) throw new Error('Gemini returned empty weeks');

    return {
      title: String(data.title || `${readiness.role.title} 4-Week Roadmap`),
      summary: String(data.summary || ''),
      weeks,
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini ActionPlan Fallback]', err.message);
    return buildFallbackActionPlan(readiness, hoursPerWeek);
  }
}

function buildFallbackActionPlan(readiness, hoursPerWeek) {
  const focus = readiness.topGaps.length
    ? readiness.topGaps
    : readiness.skillBreakdown.slice(0, 3);
  const s1 = focus[0]?.name || 'JavaScript';
  const s2 = focus[1]?.name || 'React';
  const s3 = focus[2]?.name || 'Node.js & Express';
  const perTask = Math.max(1, Math.round((hoursPerWeek / 3) * 10) / 10);

  return {
    title: `${readiness.role.title} 4-Week Readiness Plan`,
    summary: `A focused ${hoursPerWeek} hrs/week roadmap targeting your biggest gaps: ${s1}, ${s2}, and ${s3}. Complete each task to move from ${readiness.overallReadiness}% toward interview readiness.`,
    source: 'heuristic-fallback',
    weeks: [
      {
        weekNumber: 1,
        theme: `Core Foundations: ${s1}`,
        goal: `Strengthen fundamentals and log one new assessment in ${s1}.`,
        tasks: [
          {
            title: `Review core patterns and edge cases in ${s1}`,
            skill: s1,
            category: 'Learn',
            estimatedHours: perTask,
            resourceHint: 'Official docs + interactive exercises',
            completed: false,
          },
          {
            title: `Solve 5 focused practice problems on ${s1}`,
            skill: s1,
            category: 'Practice',
            estimatedHours: perTask,
            resourceHint: 'Time-box to 30 mins per problem',
            completed: false,
          },
          {
            title: `Complete a mini quiz and log your score in Assessments`,
            skill: s1,
            category: 'Practice',
            estimatedHours: perTask,
            resourceHint: 'Record honest score to update readiness',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 2,
        theme: `Applied Practice: ${s2}`,
        goal: `Build a small working feature proving hands-on mastery in ${s2}.`,
        tasks: [
          {
            title: `Study architecture and common mistakes in ${s2}`,
            skill: s2,
            category: 'Learn',
            estimatedHours: perTask,
            resourceHint: 'Build small sandbox snippets while reading',
            completed: false,
          },
          {
            title: `Add one portfolio feature combining ${s1} and ${s2}`,
            skill: s2,
            category: 'Build',
            estimatedHours: perTask,
            resourceHint: 'Push clean commits to GitHub with README',
            completed: false,
          },
          {
            title: `Peer-review or refactor your code for readability`,
            skill: s2,
            category: 'Build',
            estimatedHours: perTask,
            resourceHint: 'Check error handling and edge cases',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 3,
        theme: `Integration & Depth: ${s3}`,
        goal: `Ship an end-to-end mini-project and link evidence URL.`,
        tasks: [
          {
            title: `Design data flow and API/system contracts for ${s3}`,
            skill: s3,
            category: 'Learn',
            estimatedHours: perTask,
            resourceHint: 'Sketch routes/components before coding',
            completed: false,
          },
          {
            title: `Implement and deploy your mini-project`,
            skill: s3,
            category: 'Build',
            estimatedHours: perTask,
            resourceHint: 'Use Render/Vercel/Railway free tier',
            completed: false,
          },
          {
            title: `Log the completed project in the Projects Hub`,
            skill: s3,
            category: 'Build',
            estimatedHours: 1,
            resourceHint: 'Include live or repo link for bonus evidence score',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 4,
        theme: 'Mock Interviews & Readiness Review',
        goal: 'Validate skills under interview conditions and fix final weak spots.',
        tasks: [
          {
            title: `Run a mock interview focusing on ${s1} and ${s2}`,
            skill: s1,
            category: 'Interview',
            estimatedHours: perTask,
            resourceHint: 'Use Pathfinder Interview Coach',
            completed: false,
          },
          {
            title: 'Write crisp STAR stories for your top 2 projects',
            skill: s3,
            category: 'Interview',
            estimatedHours: perTask,
            resourceHint: 'Situation, Task, Action, measurable Result',
            completed: false,
          },
          {
            title: 'Re-run readiness insight and set next month targets',
            skill: s2,
            category: 'Practice',
            estimatedHours: 1.5,
            resourceHint: 'Compare week 1 vs week 4 scores',
            completed: false,
          },
        ],
      },
    ],
  };
}

/* -------------------- 3. MOCK INTERVIEW QUESTIONS -------------------- */

export async function generateInterviewQuestions({
  roleTitle,
  focusSkills,
  difficulty = 'Medium',
  count = 4,
  companyFocus = '',
}) {
  try {
    const data = await callGeminiJson(
      `Generate ${count} realistic technical/behavioral college-placement interview questions for a "${roleTitle}" candidate.
Focus skills: ${focusSkills.join(', ')}.
Difficulty: ${difficulty}.
${companyFocus ? `Company bar & style emphasis: ${companyFocus}` : ''}

Return JSON with this exact shape:
{
  "questions": [
    {
      "prompt": "Clear, specific interview question",
      "skill": "Exact skill name from focus skills",
      "difficulty": "${difficulty}"
    }
  ]
}`,
      SYSTEM_GUARDRAIL
    );

    const questions = Array.isArray(data.questions)
      ? data.questions.slice(0, count).map((q, i) => ({
          prompt: String(q.prompt),
          skill: String(q.skill || focusSkills[i % focusSkills.length] || 'General'),
          difficulty: ['Easy', 'Medium', 'Hard'].includes(q.difficulty) ? q.difficulty : difficulty,
          answer: '',
        }))
      : [];

    if (!questions.length) throw new Error('Gemini returned empty questions');
    return { questions, source: 'gemini' };
  } catch (err) {
    console.warn('[Gemini Interview Gen Fallback]', err.message);
    return {
      source: 'heuristic-fallback',
      questions: buildFallbackQuestions(focusSkills, difficulty, count),
    };
  }
}

function buildFallbackQuestions(focusSkills, difficulty, count) {
  const bank = {
    JavaScript:
      'Explain how event loop, microtasks (Promises), and macrotasks work in JavaScript with a real example from your projects.',
    React:
      'How do you decide between local component state, Context API, and lifted state? Describe a re-render issue you solved.',
    'Node.js & Express':
      'How would you structure Express middleware for authentication, request validation, and centralized error handling?',
    'MongoDB / Databases':
      'When would you embed documents vs. reference documents in MongoDB? Give an example using a student-platform schema.',
    'REST API Design':
      'What makes a REST API well-designed? Explain status codes, idempotency, pagination, and input validation.',
    'Prompt Engineering':
      'How do you design prompts so an LLM reliably returns structured JSON while minimizing hallucinations and bias?',
    'LLM API Integration':
      'How would you handle API rate limits, latency, retries, and graceful fallbacks when integrating Gemini into a web app?',
    'AI Evaluation & Safety':
      'Describe how you would benchmark an AI recommendation system and test it for fairness/bias across student profiles.',
    'Problem Solving & DSA':
      'Walk through how you break down an unfamiliar coding problem, analyze time/space complexity, and test edge cases.',
    'Git & Collaboration':
      'Describe your team Git workflow for handling feature branches, pull request reviews, and resolving merge conflicts.',
  };

  const skills = focusSkills.length ? focusSkills : ['JavaScript', 'React', 'Node.js & Express', 'REST API Design'];
  return Array.from({ length: count }, (_, idx) => {
    const skill = skills[idx % skills.length];
    return {
      prompt:
        bank[skill] ||
        `Describe a real project where you applied ${skill}. What challenge did you face, what trade-off did you make, and what was the outcome?`,
      skill,
      difficulty,
      answer: '',
    };
  });
}

/* -------------------- 4. EVALUATE INTERVIEW ANSWERS -------------------- */

export async function evaluateInterviewAnswers({ roleTitle, questions }) {
  try {
    const data = await callGeminiJson(
      `Evaluate these candidate interview answers for a "${roleTitle}" role fairly and constructively.
Score each answer from 0 to 100 based on technical accuracy, clarity, structure, and real-world depth.
Return JSON with this exact shape:
{
  "overallScore": 75,
  "overallFeedback": "2-3 sentence summary of overall interview performance",
  "evaluations": [
    {
      "index": 0,
      "score": 78,
      "feedback": "Specific constructive feedback referencing the answer",
      "strengths": ["specific strength"],
      "improvements": ["specific improvement tip"]
    }
  ]
}

Q&A pairs:
${JSON.stringify(
  questions.map((q, index) => ({ index, skill: q.skill, question: q.prompt, answer: q.answer })),
  null,
  2
)}`,
      SYSTEM_GUARDRAIL
    );

    const evalMap = new Map();
    for (const ev of data.evaluations || []) {
      evalMap.set(Number(ev.index), ev);
    }

    const updated = questions.map((q, idx) => {
      const ev = evalMap.get(idx);
      const score = ev ? Math.max(0, Math.min(100, Math.round(Number(ev.score) || 0))) : 50;
      return {
        prompt: q.prompt,
        skill: q.skill,
        difficulty: q.difficulty,
        answer: q.answer,
        score,
        feedback: ev?.feedback || 'Answer recorded. Provide deeper examples for a higher score.',
        strengths: Array.isArray(ev?.strengths) ? ev.strengths.slice(0, 3) : [],
        improvements: Array.isArray(ev?.improvements) ? ev.improvements.slice(0, 3) : [],
      };
    });

    const overallScore =
      typeof data.overallScore === 'number'
        ? Math.max(0, Math.min(100, Math.round(data.overallScore)))
        : Math.round(updated.reduce((s, q) => s + q.score, 0) / Math.max(1, updated.length));

    return {
      questions: updated,
      overallScore,
      overallFeedback: String(data.overallFeedback || 'Evaluation complete.'),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini Interview Eval Fallback]', err.message);
    return evaluateFallbackAnswers(questions);
  }
}

function evaluateFallbackAnswers(questions) {
  const technicalSignals = [
    'because',
    'example',
    'trade-off',
    'complexity',
    'error',
    'security',
    'index',
    'async',
    'promise',
    'state',
    'middleware',
    'schema',
    'validate',
    'test',
    'api',
    'json',
    'fallback',
    'latency',
    'performance',
  ];

  const updated = questions.map((q) => {
    const answer = (q.answer || '').trim();
    const words = answer ? answer.split(/\s+/).length : 0;
    const lower = answer.toLowerCase();
    const keywordHits = technicalSignals.filter((k) => lower.includes(k)).length;

    let score = 0;
    if (words === 0) score = 0;
    else {
      score = Math.min(92, 32 + Math.min(35, words * 0.9) + Math.min(25, keywordHits * 5));
    }
    score = Math.round(score);

    const strengths = [];
    const improvements = [];
    if (words >= 35) strengths.push('Good answer depth and explanation length.');
    if (keywordHits >= 2) strengths.push('Uses relevant technical vocabulary and reasoning.');
    if (!strengths.length && words > 0) strengths.push('Attempted the question directly.');

    if (words < 25) improvements.push('Expand with a concrete example or step-by-step walkthrough.');
    if (keywordHits < 2) improvements.push(`Include key trade-offs, edge cases, or patterns specific to ${q.skill}.`);
    if (words === 0) improvements.push('No answer provided — try writing even a brief structured response.');

    return {
      prompt: q.prompt,
      skill: q.skill,
      difficulty: q.difficulty,
      answer: q.answer,
      score,
      feedback:
        words === 0
          ? 'No response submitted for this question.'
          : score >= 75
          ? `Solid answer covering core concepts in ${q.skill}. Adding metrics or production edge cases would make it stand out.`
          : `Decent starting point on ${q.skill}, but strengthen it with a concrete example and explicit trade-offs.`,
      strengths,
      improvements,
    };
  });

  const overallScore = Math.round(
    updated.reduce((s, q) => s + q.score, 0) / Math.max(1, updated.length)
  );

  return {
    questions: updated,
    overallScore,
    overallFeedback: `Heuristic evaluation completed (add GEMINI_API_KEY in server/.env for deep LLM grading). Average score: ${overallScore}%.`,
    source: 'heuristic-fallback',
  };
}

/* -------------------- 5. AI STUDY GUIDE GENERATOR -------------------- */

export async function generateStudyGuide({ skill, level = 'Intermediate', targetRole = 'Software Developer', gap = 0 }) {
  try {
    const data = await callGeminiJson(
      `Create a crisp, practical study guide for a college student learning "${skill}" at the "${level}" level.
Target role: "${targetRole}". Current skill gap: ${gap} points.

Return JSON with this exact shape:
{
  "title": "Short engaging study guide title",
  "overview": "2-3 sentence clear overview of why this skill matters and what to master",
  "keyConcepts": ["concept 1 with concise explanation", "concept 2", "concept 3", "concept 4"],
  "roadmapSteps": ["step 1", "step 2", "step 3", "step 4"],
  "codeExample": "Short practical JavaScript/pseudocode example demonstrating the core pattern (no markdown backticks)",
  "miniProject": "One concrete mini-project idea to build in 2-4 hours",
  "commonMistakes": ["mistake 1", "mistake 2", "mistake 3"],
  "selfCheckQuestions": ["quick self-test question 1", "question 2", "question 3"],
  "recommendedSearches": [
    { "label": "Short YouTube search label", "type": "YouTube", "queryOrUrl": "plain search phrase for YouTube" },
    { "label": "Short MDN/Docs search label", "type": "MDN & Docs", "queryOrUrl": "plain search phrase for MDN" },
    { "label": "Short practice resource label", "type": "Practice", "queryOrUrl": "plain search phrase" }
  ]
}`,
      SYSTEM_GUARDRAIL
    );

    const searches = Array.isArray(data.recommendedSearches)
      ? data.recommendedSearches.slice(0, 4).map((r) => {
          const type = ['YouTube', 'MDN & Docs', 'Practice'].includes(r.type) ? r.type : 'MDN & Docs';
          const raw = String(r.queryOrUrl || skill);
          const url = raw.startsWith('http')
            ? raw
            : type === 'YouTube'
            ? `https://www.youtube.com/results?search_query=${encodeURIComponent(raw)}`
            : `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(raw)}`;
          return {
            label: String(r.label || `${skill} (${type})`),
            type,
            queryOrUrl: url,
          };
        })
      : [];

    return {
      title: String(data.title || `${skill} (${level}) Study Guide`),
      overview: String(data.overview || ''),
      keyConcepts: Array.isArray(data.keyConcepts) ? data.keyConcepts.slice(0, 6) : [],
      roadmapSteps: Array.isArray(data.roadmapSteps) ? data.roadmapSteps.slice(0, 6) : [],
      codeExample: String(data.codeExample || ''),
      miniProject: String(data.miniProject || ''),
      commonMistakes: Array.isArray(data.commonMistakes) ? data.commonMistakes.slice(0, 5) : [],
      selfCheckQuestions: Array.isArray(data.selfCheckQuestions) ? data.selfCheckQuestions.slice(0, 5) : [],
      recommendedSearches: searches,
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini StudyGuide Fallback]', err.message);
    return buildFallbackStudyGuide(skill, level, targetRole);
  }
}

function buildFallbackStudyGuide(skill, level, targetRole) {
  const skillData = {
    JavaScript: {
      overview: `JavaScript is the backbone of ${targetRole} interviews. Focus on closures, async/await, event loop execution order, and immutable array/object transforms.`,
      keyConcepts: [
        'Execution context, lexical scope, and closures',
        'Promises, async/await, try/catch, and Promise.all vs Promise.allSettled',
        'Event loop: call stack, microtask queue (Promises), and macrotask queue (timers)',
        'Array methods (map, filter, reduce) and immutability with spread/rest',
      ],
      codeExample: `// Async/await with clean error handling & parallel fetch\nasync function loadStudentBundle(id) {\n  try {\n    const [profile, exams] = await Promise.all([\n      fetch(\`/api/students/\${id}\`).then((r) => r.json()),\n      fetch(\`/api/exams?student=\${id}\`).then((r) => r.json()),\n    ]);\n    return { profile, exams };\n  } catch (err) {\n    console.error('Failed to load bundle:', err.message);\n    return null;\n  }\n}`,
      miniProject: 'Build a small CLI or browser Fetch Dashboard that loads GitHub repo stats in parallel with Promise.allSettled and handles offline/404 errors gracefully.',
      commonMistakes: [
        'Forgetting `await` inside async functions or swallowing errors without try/catch',
        'Mutating arrays/objects directly instead of returning new copies',
        'Confusing `==` type coercion with strict `===` equality',
      ],
      selfCheckQuestions: [
        'Why do Promise callbacks execute before `setTimeout(fn, 0)`?',
        'What is the difference between `null`, `undefined`, and `??` vs `||`?',
        'How does a closure retain access to outer variables?',
      ],
    },
    React: {
      overview: `React powers modern interactive UIs for ${targetRole} roles. Master component composition, unidirectional data flow, hooks, and avoiding unnecessary re-renders.`,
      keyConcepts: [
        'Props vs local state (`useState`) and lifting shared state up',
        'Side effects and cleanup functions with `useEffect` dependency arrays',
        'Stable `key` props for list reconciliation and controlled form inputs',
        'Context API for global state (auth/theme) and custom hooks for reuse',
      ],
      codeExample: `// Clean useEffect with AbortController cleanup\nfunction UserCard({ userId }) {\n  const [user, setUser] = useState(null);\n  useEffect(() => {\n    const controller = new AbortController();\n    fetch(\`/api/users/\${userId}\`, { signal: controller.signal })\n      .then((r) => r.json())\n      .then(setUser)\n      .catch((e) => e.name !== 'AbortError' && console.error(e));\n    return () => controller.abort();\n  }, [userId]);\n  return <div>{user?.name || 'Loading...'}</div>;\n}`,
      miniProject: 'Build a searchable, filterable Flashcard Quiz widget in React using custom hooks (`useLocalStorage`) and clean loading/empty states.',
      commonMistakes: [
        'Mutating state arrays with `.push()` instead of `[...prev, item]`',
        'Missing dependencies in `useEffect` or omitting cleanup on async fetches',
        'Using array index as `key` on lists that can be reordered or deleted',
      ],
      selfCheckQuestions: [
        'Why does mutating a state array directly fail to trigger a re-render?',
        'When should you use `useRef` instead of `useState`?',
        'How do you prevent stale closures inside `useEffect`?',
      ],
    },
    'Node.js & Express': {
      overview: `Node.js & Express handle server routing, auth, and business logic for ${targetRole} backends. Focus on middleware pipelines, validation, and centralized error handling.`,
      keyConcepts: [
        'Express middleware chain `(req, res, next)` and 4-arg error middleware `(err, req, res, next)`',
        'JWT authentication + bcrypt password hashing in protected routes',
        'Schema validation (Zod/Joi) before touching the database',
        'Non-blocking async I/O and hiding internal stack traces in production',
      ],
      codeExample: `// Express route with Zod validation & error forwarding\nrouter.post('/notes', protect, async (req, res, next) => {\n  try {\n    const { title } = noteSchema.parse(req.body);\n    const note = await Note.create({ title, user: req.user._id });\n    res.status(201).json({ note });\n  } catch (err) {\n    next(err);\n  }\n});`,
      miniProject: 'Build a 4-endpoint Notes REST API with JWT auth, Zod validation, and a centralized error handler returning clean 400/401/404 JSON.',
      commonMistakes: [
        'Forgetting `next(err)` in async routes, causing unhandled promise rejections',
        'Storing plain-text passwords or hardcoding `JWT_SECRET` in source code',
        'Not calling `next()` or `res.json()` inside custom middleware (hanging requests)',
      ],
      selfCheckQuestions: [
        'How does Express distinguish normal middleware from error-handling middleware?',
        'What is the difference between `401 Unauthorized` and `403 Forbidden`?',
        'Why should `express.json()` run before your route handlers?',
      ],
    },
    'MongoDB / Databases': {
      overview: `MongoDB & Mongoose knowledge is essential for ${targetRole} interviews. Focus on document modeling (embed vs reference), indexing, and aggregation pipelines.`,
      keyConcepts: [
        'Embedding bounded 1-to-few subdocuments vs referencing with `ObjectId`',
        'Single-field, compound, and unique indexes to avoid full collection scans',
        'Aggregation pipelines (`$match`, `$group`, `$sort`, `$lookup`)',
        'Mongoose schema validation, `.lean()` for fast reads, and pagination',
      ],
      codeExample: `// Aggregation pipeline: average exam score per skill\nconst summary = await ExamSession.aggregate([\n  { $match: { user: req.user._id, status: 'Completed' } },\n  { $group: { _id: '$skill', avgPct: { $avg: '$percentage' }, attempts: { $sum: 1 } } },\n  { $sort: { avgPct: -1 } }\n]);`,
      miniProject: 'Design a MongoDB schema for a Course & Quiz tracker, add compound indexes, and write an aggregation query returning top-scoring topics.',
      commonMistakes: [
        'Embedding unbounded arrays (like thousands of logs) inside a single 16MB document',
        'Querying unindexed fields on large collections',
        'Forgetting `.lean()` on read-only API endpoints',
      ],
      selfCheckQuestions: [
        'When should you embed a subdocument vs reference another collection?',
        'Why should `$match` be placed as early as possible in an aggregation pipeline?',
        'What does `{ unique: true }` do at the MongoDB index level?',
      ],
    },
    'REST API Design': {
      overview: `Clean REST API design makes frontend-backend integration predictable. Master HTTP semantics, status codes, idempotency, pagination, and error contracts.`,
      keyConcepts: [
        'Resource-oriented URLs (`/api/exams/:id`) and proper HTTP verbs (GET, POST, PUT, PATCH, DELETE)',
        'Accurate status codes: 200, 201, 204, 400, 401, 403, 404, 409, 500',
        'Idempotency (PUT/DELETE) vs non-idempotent creation (POST)',
        'Pagination, filtering, CORS headers, and consistent JSON error shapes',
      ],
      codeExample: `// Paginated REST endpoint pattern\nrouter.get('/items', async (req, res) => {\n  const page = Math.max(1, Number(req.query.page) || 1);\n  const limit = Math.min(50, Number(req.query.limit) || 10);\n  const items = await Item.find().skip((page - 1) * limit).limit(limit).lean();\n  res.json({ page, limit, items });\n});`,
      miniProject: 'Document and build a paginated, filterable REST resource with consistent `{ message, errors }` validation responses.',
      commonMistakes: [
        'Using `GET` to mutate data or returning `200 OK` on validation failures',
        'Returning unbounded database arrays without pagination',
        'Putting verbs in URLs like `/api/getAllUsers` instead of `/api/users`',
      ],
      selfCheckQuestions: [
        'Why is `PUT` considered idempotent while `POST` is not?',
        'When should an API return `201 Created` vs `200 OK`?',
        'How do you version a breaking API change without breaking existing clients?',
      ],
    },
  };

  const specific = skillData[skill];
  return {
    title: `${skill} — ${level} Study Guide`,
    overview:
      specific?.overview ||
      `${skill} is a core competency for ${targetRole} roles. At the ${level} level, focus on mental models, clean implementation patterns, and building a small verifiable example.`,
    keyConcepts: specific?.keyConcepts || [
      `Core fundamentals and mental model of ${skill}`,
      `Common real-world patterns and best practices at the ${level} level`,
      'Debugging errors systematically and reading official documentation',
      'Trade-offs, performance basics, and interview edge cases',
    ],
    roadmapSteps: [
      `Read the official docs / MDN overview for ${skill} (45–60 mins)`,
      `Watch one concise YouTube crash course while coding along`,
      `Build the mini-project below without copying blindly`,
      `Take a ${level} Skill Exam in Pathfinder to measure your improvement`,
    ],
    codeExample:
      specific?.codeExample ||
      `// Practice checklist for ${skill} (${level})\n// 1. Define the input and expected output\n// 2. Write the simplest working solution\n// 3. Test edge cases (empty, invalid, large inputs)\n// 4. Refactor for clarity and take a Skill Exam`,
    miniProject:
      specific?.miniProject ||
      `Build a focused 2–3 hour mini feature that demonstrates ${skill} end-to-end, test edge cases, and explain your design trade-offs.`,
    commonMistakes: specific?.commonMistakes || [
      'Watching tutorials passively without typing or modifying the code',
      'Skipping error handling and edge-case testing',
      'Memorizing syntax instead of understanding why a pattern is used',
    ],
    selfCheckQuestions: specific?.selfCheckQuestions || [
      `In one minute, how would you explain ${skill} to a first-year student?`,
      `What is the most common bug you've encountered with ${skill} and how did you debug it?`,
      `When would you choose an alternative approach instead of your default pattern in ${skill}?`,
    ],
    recommendedSearches: [
      {
        label: `${skill} ${level} YouTube Crash Course`,
        type: 'YouTube',
        queryOrUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${skill} ${level} tutorial`)}`,
      },
      {
        label: `${skill} on MDN Web Docs`,
        type: 'MDN & Docs',
        queryOrUrl: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(skill)}`,
      },
      {
        label: `${skill} Practice Exercises`,
        type: 'Practice',
        queryOrUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${skill} practice exercises interview`)}`,
      },
    ],
    source: 'heuristic-fallback',
  };
}

/* -------------------- 6. AI DOUBT SOLVER -------------------- */

export async function solveDoubt({ question, skill = 'General', targetRole = 'Software Developer', history = [] }) {
  const recentHistory = history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 500),
  }));

  try {
    const data = await callGeminiJson(
      `A college student targeting "${targetRole}" has a doubt related to "${skill}".
Answer clearly like a great mentor: start with a direct explanation, give a simple analogy if helpful, include a concise code snippet if relevant, and suggest 2-3 smart follow-up questions.

Recent conversation context:
${JSON.stringify(recentHistory)}

Student's question:
"${question}"

Return JSON with this exact shape:
{
  "answer": "Clear, structured explanation in plain text paragraphs (no markdown headings or triple backticks)",
  "codeSnippet": "Short helpful code example or empty string if not needed",
  "followUpQuestions": ["short follow-up question 1", "short follow-up question 2"]
}`,
      SYSTEM_GUARDRAIL
    );

    return {
      content: String(data.answer || 'Here is an explanation for your question.'),
      codeSnippet: String(data.codeSnippet || ''),
      followUpQuestions: Array.isArray(data.followUpQuestions)
        ? data.followUpQuestions.slice(0, 3).map(String)
        : [],
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini DoubtSolver Fallback]', err.message);
    return buildFallbackDoubtAnswer(question, skill);
  }
}

function buildFallbackDoubtAnswer(question, skill) {
  const q = question.toLowerCase();

  if (q.includes('async') || q.includes('promise') || q.includes('event loop')) {
    return {
      content:
        'A Promise represents a value that will finish in the future (pending, fulfilled, or rejected). async/await is cleaner syntax built on top of Promises so asynchronous code reads top-to-bottom like synchronous code.\n\nIn the JavaScript event loop, synchronous code runs first, then Promise callbacks (microtask queue), and finally timers like setTimeout (macrotask queue). Always wrap await calls in try/catch to handle rejections safely.',
      codeSnippet: `async function loadData() {\n  try {\n    const res = await fetch('/api/health');\n    const data = await res.json();\n    console.log(data);\n  } catch (err) {\n    console.error('Handled error:', err.message);\n  }\n}`,
      followUpQuestions: [
        'What is the difference between Promise.all and Promise.allSettled?',
        'Why does setTimeout(fn, 0) run after Promise.resolve().then()?',
      ],
      source: 'heuristic-fallback',
    };
  }

  if (q.includes('mongodb') || q.includes('sql') || q.includes('nosql') || q.includes('embed') || q.includes('reference')) {
    return {
      content:
        'SQL databases store structured data in related tables with fixed schemas and strong joins. MongoDB stores flexible JSON-like documents in collections.\n\nRule of thumb for MongoDB schema design: embed related data when it is small, owned by one parent, and always read together (like tasks inside an ActionPlan week). Reference by ObjectId when data grows large, changes frequently, or is shared across records (like Assessments referencing a User).',
      codeSnippet: `// Reference: Assessment -> User\nuser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }\n\n// Embed: ActionPlan -> weeks -> tasks\nweeks: [{ weekNumber: Number, theme: String, tasks: [{ title: String }] }]`,
      followUpQuestions: [
        'When should I add a compound index in MongoDB?',
        'How does $lookup work in a MongoDB aggregation pipeline?',
      ],
      source: 'heuristic-fallback',
    };
  }

  if (q.includes('usestate') || q.includes('useeffect') || q.includes('context') || q.includes('re-render') || q.includes('react')) {
    return {
      content:
        'In React, components re-render whenever their state or props change. useState holds local UI values, while useEffect synchronizes with external systems (like API fetches or timers) after render.\n\nKeep state as close as possible to where it is used. Only lift state up or move it into Context API when multiple distant components truly need it (like logged-in user auth or theme).',
      codeSnippet: `useEffect(() => {\n  let active = true;\n  fetch('/api/dashboard')\n    .then((r) => r.json())\n    .then((d) => { if (active) setData(d); });\n  return () => { active = false; };\n}, []);`,
      followUpQuestions: [
        'Why does useEffect sometimes run twice in React StrictMode?',
        'When should I use useMemo vs simple variables?',
      ],
      source: 'heuristic-fallback',
    };
  }

  if (q.includes('jwt') || q.includes('auth') || q.includes('bcrypt') || q.includes('middleware')) {
    return {
      content:
        'Never store plain-text passwords — hash them with bcrypt before saving to MongoDB. When a user logs in, verify the password with bcrypt.compare() and issue a signed JWT token containing the user ID and expiry.\n\nOn protected routes, Express middleware reads the Authorization: Bearer <token> header, verifies the signature with JWT_SECRET, and attaches the user to req.user.',
      codeSnippet: `// Express auth header check\nconst token = req.headers.authorization?.replace('Bearer ', '');\nconst decoded = jwt.verify(token, process.env.JWT_SECRET);\nreq.user = await User.findById(decoded.id);`,
      followUpQuestions: [
        'Where should a React app safely store auth tokens?',
        'What is the difference between 401 Unauthorized and 403 Forbidden?',
      ],
      source: 'heuristic-fallback',
    };
  }

  return {
    content:
      `Great question about ${skill}! (Running in built-in heuristic mode — add GEMINI_API_KEY in server/.env for full conversational AI explanations.)\n\nTo master "${question}", break it into 3 parts:\n1. Core definition: What problem does this concept solve?\n2. Minimal working example: Build a 15-line snippet testing one happy path and one edge case.\n3. Trade-off check: When would you NOT use this approach?\n\nCheck the matching MDN / Official Docs and YouTube cards inside the Resources Library tab for deep walkthroughs.`,
    codeSnippet: '',
    followUpQuestions: [
      `Can you give me a real-world example of ${skill}?`,
      `What are common interview questions on ${skill}?`,
    ],
    source: 'heuristic-fallback',
  };
}

/* -------------------- 7. SKILL EXAM MCQ GENERATOR -------------------- */

export async function generateExamQuestions({ skill, difficulty = 'Medium', count = 5, targetRole = 'Software Developer' }) {
  try {
    const data = await callGeminiJson(
      `Create ${count} accurate, unambiguous multiple-choice exam questions to test a college student's "${skill}" knowledge at "${difficulty}" difficulty for a "${targetRole}" role.

Return JSON with this exact shape:
{
  "questions": [
    {
      "prompt": "Clear technical question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "1-2 sentence explanation of why the correct option is right"
    }
  ]
}
Ensure every question has exactly 4 options and correctIndex is 0, 1, 2, or 3.`,
      SYSTEM_GUARDRAIL
    );

    const questions = Array.isArray(data.questions)
      ? data.questions
          .slice(0, count)
          .filter((q) => Array.isArray(q.options) && q.options.length === 4)
          .map((q) => ({
            prompt: String(q.prompt),
            options: q.options.map(String),
            correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
            explanation: String(q.explanation || ''),
            selectedIndex: null,
          }))
      : [];

    if (!questions.length) throw new Error('Gemini returned empty exam questions');
    return { questions, source: 'gemini' };
  } catch (err) {
    console.warn('[Gemini Exam Gen Fallback]', err.message);
    return {
      questions: buildFallbackExamQuestions(skill, count),
      source: 'heuristic-fallback',
    };
  }
}

function buildFallbackExamQuestions(skill, count = 5) {
  const bank = {
    JavaScript: [
      {
        prompt: 'Which queue has higher priority after the JavaScript call stack clears?',
        options: ['Macrotask queue (setTimeout)', 'Microtask queue (Promises)', 'Render queue', 'Network queue'],
        correctIndex: 1,
        explanation: 'Microtasks (such as Promise .then callbacks) always drain completely before the next macrotask runs.',
      },
      {
        prompt: 'What does a closure allow a function in JavaScript to do?',
        options: [
          'Run in a separate OS thread',
          'Access variables from its outer lexical scope even after the outer function returns',
          'Bypass strict mode checks',
          'Mutate const bindings',
        ],
        correctIndex: 1,
        explanation: 'A closure bundles a function together with references to its surrounding lexical environment.',
      },
      {
        prompt: 'Which method creates a shallow copy of an array without mutating the original?',
        options: ['splice()', 'sort()', 'slice()', 'push()'],
        correctIndex: 2,
        explanation: 'Array.prototype.slice() returns a new shallow-copied array, whereas splice, sort, and push mutate in place.',
      },
      {
        prompt: 'What is the result of `Promise.all([p1, p2])` if `p2` rejects?',
        options: [
          'It waits for p1 and resolves with [p1Result, null]',
          'It immediately rejects with p2’s rejection reason',
          'It retries p2 automatically',
          'It resolves with an empty array',
        ],
        correctIndex: 1,
        explanation: 'Promise.all fails fast: if any input promise rejects, the returned promise rejects immediately.',
      },
      {
        prompt: 'Which operator returns the right-hand operand only when the left-hand side is `null` or `undefined`?',
        options: ['|| (Logical OR)', '&& (Logical AND)', '?? (Nullish coalescing)', '?: (Ternary)'],
        correctIndex: 2,
        explanation: 'Nullish coalescing (??) preserves falsy values like 0 or "" and only falls back for null or undefined.',
      },
    ],
    React: [
      {
        prompt: 'Why should list items in React have a stable, unique `key` prop?',
        options: [
          'To style elements with CSS',
          'To help React identify which items changed, were added, or were removed during reconciliation',
          'To automatically sort the array',
          'To prevent useEffect from running',
        ],
        correctIndex: 1,
        explanation: 'Keys give React a stable identity across renders so DOM nodes and state stay matched to the right item.',
      },
      {
        prompt: 'When does a `useEffect(fn, [])` with an empty dependency array run?',
        options: [
          'Before every render',
          'Only once after the initial mount (plus cleanup on unmount)',
          'Every time any state changes',
          'Only when props change',
        ],
        correctIndex: 1,
        explanation: 'An empty dependency array tells React the effect depends on nothing, so it runs on mount and cleans up on unmount.',
      },
      {
        prompt: 'What happens if you mutate a React state array directly (e.g., `items.push(x); setItems(items)`)?',
        options: [
          'React re-renders faster',
          'React may skip re-rendering because the object reference did not change',
          'React throws a syntax error',
          'It triggers an infinite loop',
        ],
        correctIndex: 1,
        explanation: 'React uses Object.is reference equality; always create a new array/object (e.g., `[...items, x]`).',
      },
      {
        prompt: 'Which hook is best suited for storing a mutable value (like a timer ID or DOM node) without triggering re-renders?',
        options: ['useState', 'useEffect', 'useRef', 'useContext'],
        correctIndex: 2,
        explanation: 'useRef persists `.current` across renders without causing a re-render when updated.',
      },
      {
        prompt: 'How do you share state between two sibling components in React?',
        options: [
          'Import the sibling file directly',
          'Lift the shared state up to their closest common parent',
          'Use document.getElementById',
          'Store it in window.localStorage only',
        ],
        correctIndex: 1,
        explanation: 'Lifting state up to the closest common ancestor keeps data flow predictable via props.',
      },
    ],
    'Node.js & Express': [
      {
        prompt: 'How does Express recognize an error-handling middleware function?',
        options: [
          'It is named handleError',
          'It takes 4 parameters: (err, req, res, next)',
          'It returns a Promise',
          'It is placed at the very top of server.js',
        ],
        correctIndex: 1,
        explanation: 'Express distinguishes error-handling middleware by its 4-argument signature (err, req, res, next).',
      },
      {
        prompt: 'In Express, what happens if you forget to call `next()` and do not send a response in a middleware?',
        options: [
          'Express automatically returns 200 OK',
          'The request hangs until the client times out',
          'The server restarts',
          'Express skips to the next route',
        ],
        correctIndex: 1,
        explanation: 'Middleware must either end the request-response cycle (res.json/send) or pass control with next().',
      },
      {
        prompt: 'Why should passwords be hashed with `bcryptjs` before saving to MongoDB?',
        options: [
          'To compress the string length',
          'To ensure plain-text passwords cannot be recovered if the database is leaked',
          'To make JWT tokens shorter',
          'To speed up MongoDB indexes',
        ],
        correctIndex: 1,
        explanation: 'Salted bcrypt hashes are one-way and slow by design, protecting user passwords against rainbow-table/brute-force attacks.',
      },
      {
        prompt: 'Which HTTP status code is most appropriate when request body validation fails?',
        options: ['200 OK', '201 Created', '400 Bad Request', '500 Internal Server Error'],
        correctIndex: 2,
        explanation: '400 Bad Request indicates the client sent invalid or malformed input.',
      },
      {
        prompt: 'What does `express.json()` middleware do?',
        options: [
          'Connects to MongoDB',
          'Parses incoming JSON request bodies and populates req.body',
          'Compresses HTML files',
          'Verifies JWT tokens',
        ],
        correctIndex: 1,
        explanation: 'express.json() reads JSON payloads from incoming requests and attaches the parsed object to req.body.',
      },
    ],
    'MongoDB / Databases': [
      {
        prompt: 'When is embedding documents generally preferred over referencing in MongoDB?',
        options: [
          'When child data is unbounded and shared across many users',
          'When child data is small, owned by one parent, and always fetched together',
          'When you need SQL foreign key triggers',
          'Never',
        ],
        correctIndex: 1,
        explanation: 'Embedding bounded 1-to-few subdocuments avoids extra queries and keeps reads atomic.',
      },
      {
        prompt: 'What is the primary benefit of adding an index on a frequently queried field like `user` or `email`?',
        options: [
          'It encrypts the collection',
          'It avoids full collection scans, making lookups much faster',
          'It reduces RAM usage to zero',
          'It automatically deletes duplicates without config',
        ],
        correctIndex: 1,
        explanation: 'Indexes let MongoDB locate matching documents directly in a B-tree instead of scanning every document.',
      },
      {
        prompt: 'Which MongoDB aggregation stage filters documents early in the pipeline?',
        options: ['$group', '$match', '$project', '$sort'],
        correctIndex: 1,
        explanation: 'Placing $match early reduces the number of documents passed to later stages and can leverage indexes.',
      },
      {
        prompt: 'What does `.lean()` do in a Mongoose query?',
        options: [
          'Deletes unused fields from the database',
          'Returns plain JavaScript objects instead of full Mongoose documents for faster reads',
          'Validates the schema twice',
          'Closes the database connection',
        ],
        correctIndex: 1,
        explanation: 'Skipping Mongoose hydration with .lean() reduces memory and CPU overhead on read-only endpoints.',
      },
      {
        prompt: 'Which Mongoose option ensures `email` values cannot be duplicated across users?',
        options: ['trim: true', 'unique: true', 'lowercase: true', 'select: false'],
        correctIndex: 1,
        explanation: 'unique: true creates a unique index in MongoDB that rejects duplicate values.',
      },
    ],
    'REST API Design': [
      {
        prompt: 'Which HTTP method is designed to be idempotent and replace/update a resource?',
        options: ['POST', 'PUT', 'CONNECT', 'TRACE'],
        correctIndex: 1,
        explanation: 'Calling PUT repeatedly with the same payload leaves the resource in the same state, making it idempotent.',
      },
      {
        prompt: 'Which status code should be returned after successfully creating a new resource via POST?',
        options: ['200 OK', '201 Created', '204 No Content', '304 Not Modified'],
        correctIndex: 1,
        explanation: '201 Created specifically signals that a new resource was created.',
      },
      {
        prompt: 'What is the difference between 401 Unauthorized and 403 Forbidden?',
        options: [
          'They mean the exact same thing',
          '401 means authentication is missing/invalid; 403 means authenticated but lacking permission',
          '403 is only for CORS',
          '401 is a server crash',
        ],
        correctIndex: 1,
        explanation: '401 asks the client to authenticate; 403 indicates the server knows who the user is but denies access.',
      },
      {
        prompt: 'Why is pagination (limit/skip or cursor) important for list endpoints?',
        options: [
          'To hide database errors',
          'To bound response size, memory, and latency as collections grow',
          'To bypass authentication',
          'To disable caching',
        ],
        correctIndex: 1,
        explanation: 'Unbounded list queries can exhaust server memory and slow down both DB and browser.',
      },
      {
        prompt: 'Which header carries a JWT bearer token in standard REST APIs?',
        options: ['Content-Type', 'Authorization', 'Accept', 'Origin'],
        correctIndex: 1,
        explanation: 'Clients pass `Authorization: Bearer <token>` in HTTP headers.',
      },
    ],
  };

  const generic = [
    {
      prompt: `What is the best first step when learning and applying ${skill} in a real project?`,
      options: [
        'Copy a large codebase without reading it',
        'Build a small working prototype and test edge cases',
        'Memorize syntax without writing code',
        'Skip error handling until production',
      ],
      correctIndex: 1,
      explanation: 'Small working prototypes validate your mental model quickly and surface real edge cases.',
    },
    {
      prompt: `When debugging an unexpected issue in ${skill}, which approach is most reliable?`,
      options: [
        'Change multiple files randomly at once',
        'Reproduce the issue minimally, inspect inputs/outputs, and isolate the failing step',
        'Ignore warning logs',
        'Delete tests',
      ],
      correctIndex: 1,
      explanation: 'Minimal reproduction and isolating inputs/outputs pinpoint root causes fastest.',
    },
    {
      prompt: `How do interviewers evaluate strong candidates on ${skill}?`,
      options: [
        'Ability to explain trade-offs, edge cases, and real project examples',
        'Typing speed alone',
        'Using the newest buzzwords without context',
        'Avoiding questions about mistakes',
      ],
      correctIndex: 0,
      explanation: 'Understanding why an approach is chosen and its trade-offs demonstrates genuine mastery.',
    },
    {
      prompt: `Which habit most improves long-term retention of ${skill}?`,
      options: [
        'Watching 10 hours of video without coding',
        'Combining short study blocks with hands-on practice and self-testing',
        'Reading only once before an exam',
        'Skipping documentation',
      ],
      correctIndex: 1,
      explanation: 'Active recall (quizzes) plus applied building builds durable skill mastery.',
    },
    {
      prompt: `Before shipping code involving ${skill}, what should you always verify?`,
      options: [
        'Only the happy path on your own machine',
        'Input validation, error handling, and boundary/empty-input behavior',
        'That console.log is removed even if errors are silent',
        'Nothing if it compiles',
      ],
      correctIndex: 1,
      explanation: 'Validating inputs and handling edge cases prevents silent failures in production.',
    },
  ];

  const pool = bank[skill] || generic;
  return pool.slice(0, count).map((q) => ({ ...q, selectedIndex: null }));
}

/* -------------------- 8. AI RESUME ANALYZER -------------------- */

export async function analyzeResume({ resumeText, targetRole, companyTier, requiredSkills = [] }) {
  try {
    const data = await callGeminiJson(
      `Analyze this college student's resume text for a "${targetRole}" role targeting "${companyTier}".
Required role skills: ${requiredSkills.join(', ')}.

Resume text:
"""
${resumeText.slice(0, 6000)}
"""

Return JSON with this exact shape:
{
  "matchScore": 74,
  "summary": "2-3 concise sentences summarizing how well this resume fits the target role and company bar",
  "matchedKeywords": ["skill or tech found in resume"],
  "missingKeywords": ["important missing skill/keyword for this role"],
  "strengths": ["specific strength 1", "specific strength 2"],
  "improvements": ["specific actionable fix 1", "specific actionable fix 2", "specific actionable fix 3"],
  "bulletRewrites": [
    {
      "original": "A weak or generic bullet/line from the resume (or sample from their projects)",
      "improved": "Stronger XYZ/STAR-style rewrite with action verb and measurable impact",
      "reason": "Why this rewrite is stronger for recruiters"
    }
  ]
}
Keep matchedKeywords and missingKeywords under 8 items each, and bulletRewrites 2-3 items.`,
      SYSTEM_GUARDRAIL
    );

    return {
      matchScore: Math.max(0, Math.min(100, Math.round(Number(data.matchScore) || 50))),
      summary: String(data.summary || ''),
      matchedKeywords: Array.isArray(data.matchedKeywords) ? data.matchedKeywords.slice(0, 10).map(String) : [],
      missingKeywords: Array.isArray(data.missingKeywords) ? data.missingKeywords.slice(0, 10).map(String) : [],
      strengths: Array.isArray(data.strengths) ? data.strengths.slice(0, 4).map(String) : [],
      improvements: Array.isArray(data.improvements) ? data.improvements.slice(0, 5).map(String) : [],
      bulletRewrites: Array.isArray(data.bulletRewrites)
        ? data.bulletRewrites.slice(0, 3).map((b) => ({
            original: String(b.original || ''),
            improved: String(b.improved || ''),
            reason: String(b.reason || ''),
          }))
        : [],
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini Resume Fallback]', err.message);
    return buildFallbackResumeAnalysis({ resumeText, targetRole, requiredSkills });
  }
}

function buildFallbackResumeAnalysis({ resumeText, targetRole, requiredSkills }) {
  const lower = resumeText.toLowerCase();
  const matchedKeywords = requiredSkills.filter((s) => {
    const tokens = s.toLowerCase().split(/[\s/&]+/).filter((t) => t.length > 2);
    return tokens.some((t) => lower.includes(t));
  });
  const missingKeywords = requiredSkills.filter((s) => !matchedKeywords.includes(s));
  const hasMetrics = /\d+%|\d+x|\d+\+/.test(resumeText);
  const ratio = requiredSkills.length ? matchedKeywords.length / requiredSkills.length : 0.5;
  const matchScore = Math.max(25, Math.min(95, Math.round(ratio * 75 + (hasMetrics ? 15 : 0) + 10)));

  return {
    matchScore,
    summary: `Your resume matches ${matchedKeywords.length} of ${requiredSkills.length} core skills for ${targetRole} (${matchScore}% match). ${
      hasMetrics
        ? 'Good use of quantifiable metrics.'
        : 'Adding measurable metrics (latency, users, score gains) will noticeably strengthen recruiter impact.'
    }`,
    matchedKeywords,
    missingKeywords,
    strengths: [
      matchedKeywords.length
        ? `Clearly surfaces ${matchedKeywords.slice(0, 3).join(', ')}`
        : 'Structured resume text provided for analysis',
      hasMetrics ? 'Includes quantifiable numbers/outcomes' : 'Includes project/academic background',
    ],
    improvements: [
      missingKeywords.length
        ? `Add evidence or project bullets demonstrating: ${missingKeywords.slice(0, 3).join(', ')}`
        : 'Tailor top summary line directly to the target role',
      'Start every project bullet with a strong action verb (Built, Designed, Reduced, Automated)',
      'Include GitHub/live deployment links for your top 2–3 projects',
    ],
    bulletRewrites: [
      {
        original: 'Worked on a web app for college students using React and Node.js.',
        improved:
          'Architected a full-stack MERN platform with JWT auth and Gemini AI, reducing skill-gap discovery time and serving 5+ interactive modules.',
        reason: 'Replaces passive phrasing with concrete stack, ownership, and measurable scope.',
      },
    ],
    source: 'heuristic-fallback',
  };
}

/* -------------------- 9. AI CODE REVIEW & BUG FIXER -------------------- */

export async function reviewCode({ code, language = 'JavaScript', focus = 'Bug Check & Refactor' }) {
  try {
    const data = await callGeminiJson(
      `Perform a thorough, constructive senior-engineer code review on this ${language} snippet.
Review focus: ${focus}.

Code:
"""
${code.slice(0, 6000)}
"""

Return JSON with this exact shape:
{
  "qualityScore": 72,
  "summary": "2-sentence overview of code quality, correctness, and readability",
  "complexity": "Estimated time & space complexity (or N/A if UI/config)",
  "issues": [
    {
      "severity": "High | Medium | Low",
      "title": "Short issue title",
      "explanation": "Why this is a bug, security risk, or maintainability issue and how to fix it"
    }
  ],
  "refactoredCode": "Clean, improved version of the code without markdown triple backticks",
  "tips": ["best practice tip 1", "best practice tip 2"]
}`,
      SYSTEM_GUARDRAIL
    );

    return {
      qualityScore: Math.max(0, Math.min(100, Math.round(Number(data.qualityScore) || 65))),
      summary: String(data.summary || ''),
      complexity: String(data.complexity || 'N/A'),
      issues: Array.isArray(data.issues)
        ? data.issues.slice(0, 6).map((iss) => ({
            severity: ['High', 'Medium', 'Low'].includes(iss.severity) ? iss.severity : 'Medium',
            title: String(iss.title || 'Code improvement'),
            explanation: String(iss.explanation || ''),
          }))
        : [],
      refactoredCode: String(data.refactoredCode || code),
      tips: Array.isArray(data.tips) ? data.tips.slice(0, 4).map(String) : [],
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Gemini CodeReview Fallback]', err.message);
    return buildFallbackCodeReview({ code, language });
  }
}

function buildFallbackCodeReview({ code, language }) {
  const issues = [];
  if (/\bvar\b/.test(code)) {
    issues.push({
      severity: 'Medium',
      title: 'Avoid `var` declarations',
      explanation: 'Use `const` by default and `let` only when reassignment is needed to prevent function-scope hoisting bugs.',
    });
  }
  if (/==[^=]/.test(code)) {
    issues.push({
      severity: 'Medium',
      title: 'Loose equality (`==`) detected',
      explanation: 'Prefer strict equality (`===`) to avoid unexpected JavaScript type coercion.',
    });
  }
  if (/async\s+/.test(code) && !/try\s*\{/.test(code) && !/\.catch\(/.test(code)) {
    issues.push({
      severity: 'High',
      title: 'Unhandled async error path',
      explanation: 'Wrap `await` calls in `try/catch` (or forward with `next(err)`) so rejected promises do not crash or hang.',
    });
  }
  if (/console\.log\(/.test(code)) {
    issues.push({
      severity: 'Low',
      title: 'Debug `console.log` left in code',
      explanation: 'Remove stray debug logs or replace with structured error logging before production.',
    });
  }
  if (!issues.length) {
    issues.push({
      severity: 'Low',
      title: 'Verify boundary & null inputs',
      explanation: 'Add explicit guards for empty arrays, null/undefined inputs, and network failures.',
    });
  }

  const qualityScore = Math.max(40, Math.min(92, 88 - issues.length * 10));
  return {
    qualityScore,
    summary: `Static heuristic review of your ${language} snippet found ${issues.length} item(s) to tighten up (add GEMINI_API_KEY for deep semantic refactoring).`,
    complexity: 'Analyze loop nesting and async calls for O(n) vs O(n²) hotspots.',
    issues,
    refactoredCode: code
      .replace(/\bvar\b/g, 'const')
      .replace(/([^=!])==([^=])/g, '$1===$2'),
    tips: [
      'Keep functions small with early returns for invalid inputs',
      'Always handle promise rejections and non-200 HTTP responses',
    ],
    source: 'heuristic-fallback',
  };
}
