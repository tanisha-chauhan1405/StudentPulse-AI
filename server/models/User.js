import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const selfSkillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    level: { type: Number, required: true, min: 0, max: 100, default: 50 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    college: { type: String, trim: true, default: '' },
    branch: { type: String, trim: true, default: 'Computer Science' },
    semester: { type: Number, min: 1, max: 10, default: 4 },
    targetRole: { type: String, default: 'fullstack-developer' },
    companyTier: { type: String, enum: ['startup', 'product', 'service'], default: 'product' },
    careerGoal: { type: String, trim: true, maxlength: 300, default: '' },
    selfAssessedSkills: { type: [selfSkillSchema], default: [] },
    cachedInsight: {
      summary: { type: String, default: '' },
      topStrengths: { type: [String], default: [] },
      priorityGaps: { type: [String], default: [] },
      source: { type: String, default: '' },
      updatedAt: { type: Date },
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model('User', userSchema);
