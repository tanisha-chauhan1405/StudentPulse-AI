import mongoose from 'mongoose';

const examQuestionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: '' },
    selectedIndex: { type: Number, default: null },
  },
  { _id: false }
);

const examSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skill: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    questions: { type: [examQuestionSchema], default: [] },
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    previousPercentage: { type: Number, default: null },
    improvementDelta: { type: Number, default: null },
    status: { type: String, enum: ['In Progress', 'Completed'], default: 'In Progress' },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
  },
  { timestamps: true }
);

export default mongoose.model('ExamSession', examSessionSchema);
