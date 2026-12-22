import mongoose from 'mongoose';

const bulletRewriteSchema = new mongoose.Schema(
  {
    original: { type: String, required: true },
    improved: { type: String, required: true },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const resumeAnalysisSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true },
    companyTier: { type: String, default: 'product' },
    resumeSnippet: { type: String, required: true },
    matchScore: { type: Number, min: 0, max: 100, required: true },
    summary: { type: String, default: '' },
    matchedKeywords: { type: [String], default: [] },
    missingKeywords: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    bulletRewrites: { type: [bulletRewriteSchema], default: [] },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
  },
  { timestamps: true }
);

export default mongoose.model('ResumeAnalysis', resumeAnalysisSchema);
