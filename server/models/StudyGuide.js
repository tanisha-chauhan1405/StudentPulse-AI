import mongoose from 'mongoose';

const resourceHintSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    type: { type: String, enum: ['YouTube', 'MDN & Docs', 'Practice'], default: 'MDN & Docs' },
    queryOrUrl: { type: String, required: true },
  },
  { _id: false }
);

const studyGuideSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skill: { type: String, required: true, trim: true },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Intermediate' },
    title: { type: String, required: true },
    overview: { type: String, default: '' },
    keyConcepts: { type: [String], default: [] },
    roadmapSteps: { type: [String], default: [] },
    codeExample: { type: String, default: '' },
    miniProject: { type: String, default: '' },
    commonMistakes: { type: [String], default: [] },
    selfCheckQuestions: { type: [String], default: [] },
    recommendedSearches: { type: [resourceHintSchema], default: [] },
    source: { type: String, enum: ['gemini', 'heuristic-fallback'], default: 'gemini' },
  },
  { timestamps: true }
);

export default mongoose.model('StudyGuide', studyGuideSchema);
