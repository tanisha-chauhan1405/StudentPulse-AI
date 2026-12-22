/**
 * Canonical career roles and required skill benchmarks used by the
 * evidence-driven readiness engine and Gemini prompt builders.
 */
export const CAREER_ROLES = [
  {
    id: 'fullstack-developer',
    title: 'Full-Stack Web Developer',
    description: 'Builds end-to-end web applications with modern frontend, backend APIs, and databases.',
    skills: [
      { name: 'JavaScript', target: 85, weight: 0.18, category: 'Core' },
      { name: 'React', target: 80, weight: 0.18, category: 'Frontend' },
      { name: 'Node.js & Express', target: 80, weight: 0.18, category: 'Backend' },
      { name: 'MongoDB / Databases', target: 75, weight: 0.14, category: 'Database' },
      { name: 'REST API Design', target: 80, weight: 0.12, category: 'Backend' },
      { name: 'Git & Collaboration', target: 75, weight: 0.1, category: 'Engineering' },
      { name: 'Problem Solving & DSA', target: 75, weight: 0.1, category: 'Core' },
    ],
  },
  {
    id: 'frontend-engineer',
    title: 'Frontend Engineer',
    description: 'Specializes in accessible, responsive, high-performance user interfaces.',
    skills: [
      { name: 'JavaScript', target: 85, weight: 0.2, category: 'Core' },
      { name: 'React', target: 85, weight: 0.22, category: 'Frontend' },
      { name: 'HTML & CSS / Tailwind', target: 85, weight: 0.18, category: 'Frontend' },
      { name: 'State Management', target: 75, weight: 0.12, category: 'Frontend' },
      { name: 'REST API Design', target: 75, weight: 0.1, category: 'Backend' },
      { name: 'Testing & Debugging', target: 70, weight: 0.08, category: 'Engineering' },
      { name: 'Git & Collaboration', target: 75, weight: 0.1, category: 'Engineering' },
    ],
  },
  {
    id: 'backend-engineer',
    title: 'Backend Engineer',
    description: 'Designs scalable APIs, data models, authentication, and reliable server systems.',
    skills: [
      { name: 'JavaScript', target: 80, weight: 0.14, category: 'Core' },
      { name: 'Node.js & Express', target: 85, weight: 0.22, category: 'Backend' },
      { name: 'MongoDB / Databases', target: 85, weight: 0.18, category: 'Database' },
      { name: 'REST API Design', target: 85, weight: 0.16, category: 'Backend' },
      { name: 'Authentication & Security', target: 80, weight: 0.12, category: 'Engineering' },
      { name: 'Problem Solving & DSA', target: 80, weight: 0.1, category: 'Core' },
      { name: 'Git & Collaboration', target: 75, weight: 0.08, category: 'Engineering' },
    ],
  },
  {
    id: 'ai-app-developer',
    title: 'AI Application Developer',
    description: 'Integrates LLMs, prompt engineering, evaluation, and full-stack interfaces into AI products.',
    skills: [
      { name: 'JavaScript', target: 80, weight: 0.16, category: 'Core' },
      { name: 'Prompt Engineering', target: 85, weight: 0.18, category: 'AI' },
      { name: 'LLM API Integration', target: 85, weight: 0.18, category: 'AI' },
      { name: 'AI Evaluation & Safety', target: 75, weight: 0.14, category: 'AI' },
      { name: 'Node.js & Express', target: 75, weight: 0.12, category: 'Backend' },
      { name: 'React', target: 75, weight: 0.12, category: 'Frontend' },
      { name: 'MongoDB / Databases', target: 70, weight: 0.1, category: 'Database' },
    ],
  },
  {
    id: 'data-analyst',
    title: 'Software & Data Analyst',
    description: 'Analyzes structured data, builds dashboards, and turns metrics into actionable decisions.',
    skills: [
      { name: 'MongoDB / Databases', target: 85, weight: 0.2, category: 'Database' },
      { name: 'Data Visualization', target: 80, weight: 0.18, category: 'Analytics' },
      { name: 'JavaScript', target: 75, weight: 0.14, category: 'Core' },
      { name: 'Problem Solving & DSA', target: 80, weight: 0.18, category: 'Core' },
      { name: 'Statistical Thinking', target: 80, weight: 0.16, category: 'Analytics' },
      { name: 'Communication', target: 75, weight: 0.14, category: 'Soft Skills' },
    ],
  },
];

export const COMPANY_TIERS = [
  {
    id: 'startup',
    label: 'Fast-Paced Startup',
    barOffset: 0,
    focus: 'End-to-end product shipping, full-stack ownership, speed, and debugging.',
  },
  {
    id: 'product',
    label: 'Product Company (FAANG / SaaS)',
    barOffset: 8,
    focus: 'Strong DSA, clean architecture, scalability, edge cases, and system trade-offs.',
  },
  {
    id: 'service',
    label: 'Service / Enterprise MNC',
    barOffset: -5,
    focus: 'Solid core fundamentals, OOP/DBMS basics, clear communication, and reliability.',
  },
];

export function getCompanyTierById(tierId) {
  return COMPANY_TIERS.find((t) => t.id === tierId) || COMPANY_TIERS[1];
}

export function getRoleById(roleId) {
  return CAREER_ROLES.find((r) => r.id === roleId) || CAREER_ROLES[0];
}

export const ALL_SKILLS = Array.from(
  new Set(CAREER_ROLES.flatMap((role) => role.skills.map((s) => s.name)))
).sort();
