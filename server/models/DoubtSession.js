import mongoose from 'mongoose';

const doubtMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    codeSnippet: { type: String, default: '' },
    followUpQuestions: { type: [String], default: [] },
    source: { type: String, enum: ['gemini', 'heuristic-fallback', ''], default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const doubtSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    skill: { type: String, default: 'General' },
    messages: { type: [doubtMessageSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('DoubtSession', doubtSessionSchema);
