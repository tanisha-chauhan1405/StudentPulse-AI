import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true },
    skill: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    answer: { type: String, default: '' },
    score: { type: Number, min: 0, max: 100 },
    feedback: { type: String, default: '' },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
  },
  { _id: false }
);

const interviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true },
    focusSkills: { type: [String], default: [] },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    questions: { type: [questionSchema], default: [] },
    overallScore: { type: Number, min: 0, max: 100, default: null },
    overallFeedback: { type: String, default: '' },
    status: { type: String, enum: ['In Progress', 'Evaluated'], default: 'In Progress' },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
  },
  { timestamps: true }
);

export default mongoose.model('Interview', interviewSchema);
