# Pathfinder

**AI-Powered Student Success, Skill & Career Readiness Platform** built with **pure MERN Stack + Google Gemini API (JavaScript)** — no Python microservice required.

It connects student assessments, projects, certifications, mock interviews, and career goals into a single evidence-driven readiness dashboard with personalized Gemini AI action plans and built-in bias/benchmark auditing.

---

## Architecture Overview

- **Frontend (`client/`):** React 18, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons, Axios
- **Backend (`server/`):** Node.js (ESM), Express, Mongoose, JWT + bcryptjs, Zod validation
- **Database:** MongoDB (local MongoDB or MongoDB Atlas)
- **AI Layer (`server/services/geminiService.js`):** Official `@google/genai` SDK (`gemini-2.5-flash`) with structured JSON prompt engineering and safe demographic guardrails. Automatically falls back to built-in deterministic heuristics when `GEMINI_API_KEY` is unset so every feature can be tested immediately.
- **Analytics Engine (`server/services/readinessEngine.js`):** Pure JavaScript weighted scoring engine combining:
  - Assessments (exams, quizzes, coding tests): **45%**
  - Projects & certifications (complexity + status + evidence URL bonus): **30%**
  - Mock interview evaluations: **15%**
  - Self-assessed baseline rating: **10%**
- **Evaluation & Bias Audit (`server/scripts/evaluateAi.js` + `/api/evaluation/run`):** Verifies cold-start safety, score bounds, monotonicity, unknown-role fallback, and demographic/college-name parity (zero bias).

---

## Project Structure

```text
Pathfinder/
├── package.json
├── server/
│   ├── .env.example
│   ├── server.js
│   ├── config/
│   │   ├── db.js
│   │   └── roles.js              # Target roles & required skill weights
│   ├── middleware/
│   │   ├── auth.js               # JWT middleware
│   │   └── errorHandler.js       # Centralized error handling
│   ├── models/                   # User, Assessment, Project, Interview, ActionPlan
│   ├── routes/                   # REST API routes
│   ├── services/
│   │   ├── readinessEngine.js    # Evidence-driven skill-gap calculator
│   │   └── geminiService.js      # Gemini API integration + structured fallback
│   └── scripts/
│       ├── seed.js               # Sample student & evidence dataset
│       └── evaluateAi.js         # CLI benchmark & bias audit suite
└── client/
    ├── vite.config.js            # Proxies /api -> http://localhost:5000
    └── src/
        ├── api/api.js
        ├── context/AuthContext.jsx
        ├── components/           # Layout, ReadinessGauge, SkillGapChart, etc.
        └── pages/                # Dashboard, Skill Gaps, Assessments, Projects,
                                  # Interviews, Action Plan, AI Evaluation, Profile
```

---

## Quick Start

### 1. Prerequisites
- **Node.js** 18+ (tested on v22)
- **MongoDB** (local install **or** free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- **Google Gemini API Key** *(optional for initial testing; recommended for live AI)* from [Google AI Studio](https://aistudio.google.com/)

### 2. Install dependencies
```bash
npm run install:all
```

### 3. Configure environment
Copy `server/.env.example` to `server/.env` and update the values:
```bash
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/studentpulse_ai
JWT_SECRET=your_strong_random_secret_here
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

### 4. Run the app (single command!)
```bash
npm run dev
```
This starts **both** the Express API (`http://localhost:5000`) and React frontend (`http://localhost:5173`).

> **No local MongoDB installed?** No problem — in development mode, the server automatically falls back to an **in-memory MongoDB** instance and auto-seeds the demo account (`demo@pathfinder.ai` / `password123`). To persist data across restarts, set `MONGODB_URI` in `server/.env` to a free MongoDB Atlas connection string (or local MongoDB) and run `npm run seed`.

*(Or run them in two separate terminals with `npm run dev:server` and `npm run dev:client`.)*

### 6. Run the AI Benchmark & Bias Audit (CLI)
```bash
npm run eval:ai
```
You can also run it interactively inside the app under **AI Evaluation**.

---

## Suggested 4-Week / 4–5 Member Team Split

| Member | Ownership |
| --- | --- |
| **Member 1 (Backend & DB)** | MongoDB schemas, Auth, REST routes, deployment |
| **Member 2 (AI & Prompt Eng.)** | `geminiService.js`, prompt tuning, response quality checks |
| **Member 3 (Analytics & Audit)** | `readinessEngine.js`, new career roles, `evaluateAi.js` tests |
| **Member 4 (Frontend Core)** | Dashboard, Skill Gaps, Charts, Navigation & UX polish |
| **Member 5 (QA & Docs)** | Assessments/Projects/Interviews flows, user testing, demo deck |

---

## Key API Endpoints

- `GET /api/health` — API & Gemini status
- `GET /api/auth/catalog` — Career roles & skill catalog
- `POST /api/auth/register` / `POST /api/auth/login` / `GET /api/auth/me` / `PUT /api/auth/profile`
- `GET /api/dashboard` & `POST /api/dashboard/insight`
- `GET/POST/PUT/DELETE /api/assessments`
- `GET/POST/PUT/DELETE /api/projects`
- `GET /api/interviews`, `POST /api/interviews/generate`, `POST /api/interviews/:id/evaluate`, `DELETE /api/interviews/:id`
- `GET /api/action-plans`, `POST /api/action-plans/generate`, `PATCH /api/action-plans/:planId/tasks/:taskId`
- `GET /api/evaluation/run`

---

## Deployment Notes
- **Database:** MongoDB Atlas (free M0 cluster)
- **Backend:** Render / Railway (set root to `server/`, start command `node server.js`, configure `.env` secrets)
- **Frontend:** Vercel / Netlify (set root to `client/`, build command `npm run build`, output `dist/`, proxy or configure API base URL)
