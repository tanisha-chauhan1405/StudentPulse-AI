import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    skill: { type: String, default: 'General' },
    category: {
      type: String,
      enum: ['Learn', 'Build', 'Practice', 'Interview'],
      default: 'Learn',
    },
    estimatedHours: { type: Number, min: 0.5, max: 40, default: 2 },
    resourceHint: { type: String, default: '' },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const weekSchema = new mongoose.Schema(
  {
    weekNumber: { type: Number, required: true },
    theme: { type: String, required: true },
    goal: { type: String, default: '' },
    tasks: { type: [taskSchema], default: [] },
  },
  { _id: false }
);

const actionPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true },
    title: { type: String, required: true },
    summary: { type: String, default: '' },
    weeks: { type: [weekSchema], default: [] },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ActionPlan', actionPlanSchema);
