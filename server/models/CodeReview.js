import mongoose from 'mongoose';

const codeIssueSchema = new mongoose.Schema(
  {
    severity: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
    title: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const codeReviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    language: { type: String, default: 'JavaScript' },
    focus: { type: String, default: 'Bug Check & Refactor' },
    originalCode: { type: String, required: true },
    qualityScore: { type: Number, min: 0, max: 100, required: true },
    summary: { type: String, default: '' },
    complexity: { type: String, default: '' },
    issues: { type: [codeIssueSchema], default: [] },
    refactoredCode: { type: String, default: '' },
    tips: { type: [String], default: [] },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
  },
  { timestamps: true }
);

export default mongoose.model('CodeReview', codeReviewSchema);
