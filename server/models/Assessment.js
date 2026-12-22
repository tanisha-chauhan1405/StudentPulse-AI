import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    type: {
      type: String,
      enum: ['Exam', 'Quiz', 'Coding Test', 'Lab', 'Assignment'],
      default: 'Quiz',
    },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1, default: 100 },
    skills: { type: [String], default: [] },
    date: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: 400, default: '' },
  },
  { timestamps: true }
);

assessmentSchema.virtual('percentage').get(function getPercentage() {
  return this.maxScore > 0 ? Math.round((this.score / this.maxScore) * 100) : 0;
});

assessmentSchema.set('toJSON', { virtuals: true });
assessmentSchema.set('toObject', { virtuals: true });

export default mongoose.model('Assessment', assessmentSchema);
