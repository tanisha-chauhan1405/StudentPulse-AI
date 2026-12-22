import User from '../models/User.js';
import Assessment from '../models/Assessment.js';
import Project from '../models/Project.js';
import Interview from '../models/Interview.js';
import ActionPlan from '../models/ActionPlan.js';

export const DEMO_EMAIL = 'demo@pathfinder.ai';
export const DEMO_PASSWORD = 'password123';

export async function seedDemoData({ resetExisting = true } = {}) {
  let user = await User.findOne({ email: DEMO_EMAIL });
  if (user) {
    if (!resetExisting) {
      return { email: DEMO_EMAIL, password: DEMO_PASSWORD, created: false };
    }
    await Promise.all([
      Assessment.deleteMany({ user: user._id }),
      Project.deleteMany({ user: user._id }),
      Interview.deleteMany({ user: user._id }),
      ActionPlan.deleteMany({ user: user._id }),
      User.deleteOne({ _id: user._id }),
    ]);
  }

  user = await User.create({
    name: 'Ananya Verma',
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    college: 'National Institute of Technology',
    branch: 'Computer Science & Engineering',
    semester: 6,
    targetRole: 'fullstack-developer',
    careerGoal:
      'Land a Full-Stack Software Engineer internship building reliable AI-enabled web products.',
    selfAssessedSkills: [
      { name: 'JavaScript', level: 78 },
      { name: 'React', level: 72 },
      { name: 'Node.js & Express', level: 60 },
      { name: 'MongoDB / Databases', level: 55 },
      { name: 'REST API Design', level: 62 },
      { name: 'Git & Collaboration', level: 75 },
      { name: 'Problem Solving & DSA', level: 65 },
    ],
  });

  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 86400000);

  await Assessment.insertMany([
    {
      user: user._id,
      title: 'JavaScript Async & ES6 Quiz',
      type: 'Quiz',
      score: 84,
      maxScore: 100,
      skills: ['JavaScript'],
      date: daysAgo(35),
      notes: 'Strong on Promises and array helpers; missed one closure edge case.',
    },
    {
      user: user._id,
      title: 'React Hooks & Routing Lab',
      type: 'Lab',
      score: 79,
      maxScore: 100,
      skills: ['React', 'JavaScript'],
      date: daysAgo(26),
      notes: 'Clean component decomposition and state management.',
    },
    {
      user: user._id,
      title: 'DBMS & MongoDB Indexing Exam',
      type: 'Exam',
      score: 58,
      maxScore: 100,
      skills: ['MongoDB / Databases'],
      date: daysAgo(18),
      notes: 'Needs more practice on aggregation pipelines and schema indexing.',
    },
    {
      user: user._id,
      title: 'DSA Arrays & Trees Coding Test',
      type: 'Coding Test',
      score: 68,
      maxScore: 100,
      skills: ['Problem Solving & DSA', 'JavaScript'],
      date: daysAgo(10),
      notes: 'Solved 2 of 3 problems within time limit.',
    },
    {
      user: user._id,
      title: 'Express REST API Assignment',
      type: 'Assignment',
      score: 72,
      maxScore: 100,
      skills: ['Node.js & Express', 'REST API Design'],
      date: daysAgo(4),
      notes: 'Good CRUD routing; improve validation and centralized error handling.',
    },
  ]);

  await Project.insertMany([
    {
      user: user._id,
      title: 'Campus Event Hub',
      kind: 'Project',
      description:
        'React + Express web app for discovering college events, club registrations, and reminders.',
      skills: ['React', 'JavaScript', 'Git & Collaboration'],
      status: 'Completed',
      complexity: 'Intermediate',
      evidenceUrl: 'https://github.com/example/campus-event-hub',
      completedAt: daysAgo(40),
    },
    {
      user: user._id,
      title: 'Smart Study Notes API',
      kind: 'Project',
      description:
        'REST API with JWT authentication and MongoDB tagging for collaborative revision notes.',
      skills: ['Node.js & Express', 'REST API Design', 'MongoDB / Databases'],
      status: 'In Progress',
      complexity: 'Intermediate',
      evidenceUrl: 'https://github.com/example/smart-study-notes',
      completedAt: daysAgo(12),
    },
    {
      user: user._id,
      title: 'Git & Open Source Bootcamp',
      kind: 'Certification',
      description: 'Completed hands-on branching, PR review, and CI basics certification.',
      skills: ['Git & Collaboration'],
      status: 'Completed',
      complexity: 'Beginner',
      evidenceUrl: 'https://example.com/cert/git-bootcamp',
      completedAt: daysAgo(55),
    },
  ]);

  await Interview.create({
    user: user._id,
    targetRole: 'Full-Stack Web Developer',
    focusSkills: ['JavaScript', 'React', 'Node.js & Express'],
    difficulty: 'Medium',
    status: 'Evaluated',
    source: 'heuristic-fallback',
    overallScore: 71,
    overallFeedback:
      'Solid frontend understanding and clear communication. Deepen backend error handling and database query explanations.',
    questions: [
      {
        prompt:
          'Explain the JavaScript event loop and the difference between microtasks and macrotasks.',
        skill: 'JavaScript',
        difficulty: 'Medium',
        answer:
          'JavaScript runs on a single thread with a call stack. Promises go into the microtask queue which runs right after the current stack clears, before timers like setTimeout in the macrotask queue.',
        score: 82,
        feedback: 'Accurate and concise explanation of execution order.',
        strengths: ['Clearly distinguished microtasks vs macrotasks.'],
        improvements: ['Give a quick code trace example to make it even clearer.'],
      },
      {
        prompt:
          'How do you manage shared state across components in React without excessive re-renders?',
        skill: 'React',
        difficulty: 'Medium',
        answer:
          'I keep state as local as possible, lift it only when siblings need it, and use Context API for auth or theme. For large lists I split components and memoize expensive calculations.',
        score: 74,
        feedback: 'Good practical strategy for React state.',
        strengths: ['Starts with local state before reaching for global tools.'],
        improvements: [
          'Mention Context splitting or selector patterns for high-frequency updates.',
        ],
      },
      {
        prompt:
          'How would you design centralized error handling and validation in an Express API?',
        skill: 'Node.js & Express',
        difficulty: 'Medium',
        answer:
          'I use a four-argument error middleware at the end of Express routes and return proper HTTP status codes.',
        score: 57,
        feedback: 'Right idea, but needs more depth on schema validation and error classification.',
        strengths: ['Correctly identified Express error middleware signature.'],
        improvements: [
          'Discuss Zod/Joi validation, async error forwarding, and hiding stack traces in production.',
        ],
      },
    ],
  });

  await ActionPlan.create({
    user: user._id,
    targetRole: 'Full-Stack Web Developer',
    title: 'Full-Stack 4-Week Gap Closure Plan',
    summary:
      'Focused roadmap prioritizing MongoDB query depth, Node.js/Express API resilience, and DSA consistency.',
    source: 'heuristic-fallback',
    isActive: true,
    weeks: [
      {
        weekNumber: 1,
        theme: 'Database & Schema Mastery',
        goal: 'Raise MongoDB score above 75% through indexing and aggregation practice.',
        tasks: [
          {
            title: 'Practice MongoDB aggregation pipeline ($match, $group, $lookup)',
            skill: 'MongoDB / Databases',
            category: 'Learn',
            estimatedHours: 3,
            resourceHint: 'MongoDB official aggregation docs',
            completed: true,
          },
          {
            title: 'Add compound indexes to Smart Study Notes API',
            skill: 'MongoDB / Databases',
            category: 'Build',
            estimatedHours: 2,
            resourceHint: 'Verify query plans with explain()',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 2,
        theme: 'Resilient Backend APIs',
        goal: 'Complete input validation and error handling in your backend project.',
        tasks: [
          {
            title: 'Add Zod request validation to all POST/PUT routes',
            skill: 'Node.js & Express',
            category: 'Build',
            estimatedHours: 2.5,
            resourceHint: 'Return 400 with structured field errors',
            completed: false,
          },
          {
            title: 'Complete REST API design mini-quiz and log score',
            skill: 'REST API Design',
            category: 'Practice',
            estimatedHours: 1.5,
            resourceHint: 'Cover idempotency, pagination, and status codes',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 3,
        theme: 'Problem Solving & Integration',
        goal: 'Complete Smart Study Notes API and solve 6 DSA problems.',
        tasks: [
          {
            title: 'Solve 6 medium tree/hash-map problems in JavaScript',
            skill: 'Problem Solving & DSA',
            category: 'Practice',
            estimatedHours: 4,
            resourceHint: 'Track time & space complexity for each solution',
            completed: false,
          },
          {
            title: 'Ship Smart Study Notes API and mark it Completed',
            skill: 'Node.js & Express',
            category: 'Build',
            estimatedHours: 3,
            resourceHint: 'Add README + Postman/curl examples',
            completed: false,
          },
        ],
      },
      {
        weekNumber: 4,
        theme: 'Interview Readiness Sprint',
        goal: 'Score 80%+ on a fresh mock interview covering backend and DB skills.',
        tasks: [
          {
            title: 'Run a Hard/Medium mock interview on MongoDB & Express',
            skill: 'MongoDB / Databases',
            category: 'Interview',
            estimatedHours: 2,
            resourceHint: 'Use the Interview Coach tab',
            completed: false,
          },
          {
            title: 'Refresh AI readiness insight and compare growth',
            skill: 'REST API Design',
            category: 'Practice',
            estimatedHours: 1,
            resourceHint: 'Document improvements for your portfolio',
            completed: false,
          },
        ],
      },
    ],
  });

  return { email: DEMO_EMAIL, password: DEMO_PASSWORD, created: true };
}
