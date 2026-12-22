import './config/loadEnv.js';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { connectDB } from './config/db.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { isGeminiConfigured } from './services/geminiService.js';
import { seedDemoData, DEMO_EMAIL, DEMO_PASSWORD } from './scripts/seedData.js';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import actionPlanRoutes from './routes/actionPlanRoutes.js';
import examRoutes from './routes/examRoutes.js';
import studyRoutes from './routes/studyRoutes.js';
import careerLabRoutes from './routes/careerLabRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;
let dbMode = 'external';

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Pathfinder API',
    database: dbMode,
    geminiConfigured: isGeminiConfigured(),
    model: isGeminiConfigured() ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : 'heuristic-fallback',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/action-plans', actionPlanRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/career-lab', careerLabRoutes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  try {
    const result = await connectDB({ allowMemoryFallback: true });
    dbMode = result.mode;

    if (dbMode === 'memory') {
      await seedDemoData({ resetExisting: false });
      console.log(`Auto-seeded demo account -> ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
      console.log('Note: In-memory data resets when the server restarts. Add a MongoDB Atlas URI in server/.env for persistent storage.');
    }

    app.listen(PORT, () => {
      console.log(`Pathfinder server running on http://localhost:${PORT}`);
      console.log(
        `Gemini AI mode: ${
          isGeminiConfigured()
            ? `LIVE (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`
            : 'HEURISTIC FALLBACK (add GEMINI_API_KEY in server/.env for live Gemini)'
        }`
      );
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
