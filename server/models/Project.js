import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    kind: {
      type: String,
      enum: ['Project', 'Certification', 'Hackathon', 'Internship'],
      default: 'Project',
    },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    skills: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['Completed', 'In Progress', 'Planned'],
      default: 'Completed',
    },
    complexity: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Intermediate',
    },
    evidenceUrl: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Project', projectSchema);
