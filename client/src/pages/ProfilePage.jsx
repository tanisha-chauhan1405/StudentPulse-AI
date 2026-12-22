import { useState, useEffect } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/api.js';

export default function ProfilePage() {
  const { user, catalog, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: '',
    college: '',
    branch: '',
    semester: 4,
    targetRole: 'fullstack-developer',
    careerGoal: '',
  });
  const [ratings, setRatings] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      college: user.college || '',
      branch: user.branch || '',
      semester: user.semester || 4,
      targetRole: user.targetRole || 'fullstack-developer',
      careerGoal: user.careerGoal || '',
    });
    const map = {};
    for (const s of user.selfAssessedSkills || []) {
      map[s.name] = s.level;
    }
    setRatings(map);
  }, [user]);

  const roleSkills =
    catalog.roles.find((r) => r.id === form.targetRole)?.skills.map((s) => s.name) || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const selfAssessedSkills = Object.entries(ratings).map(([name, level]) => ({
        name,
        level: Number(level),
      }));
      await updateProfile({
        ...form,
        semester: Number(form.semester),
        selfAssessedSkills,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Student Profile &amp; Goals</h1>
        <p className="mt-1 text-sm text-slate-500">
          Update your career target and baseline self-assessed skill confidence.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card space-y-4 p-6">
          <h2 className="text-base font-bold text-slate-900">Academic &amp; Career Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                className="input-field"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">College</label>
              <input
                className="input-field"
                value={form.college}
                onChange={(e) => setForm({ ...form, college: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Branch / Major</label>
              <input
                className="input-field"
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Semester</label>
              <input
                type="number"
                min={1}
                max={10}
                className="input-field"
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Target Career Role</label>
              <select
                className="input-field"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              >
                {catalog.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Career Goal Statement</label>
              <textarea
                rows={2}
                className="input-field"
                placeholder="What role or impact are you aiming for?"
                value={form.careerGoal}
                onChange={(e) => setForm({ ...form, careerGoal: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="card space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Self-Assessed Skill Confidence</h2>
            <p className="text-xs text-slate-500">
              Counts for 10% of each skill score until backed by assessments, projects, and interviews.
            </p>
          </div>
          <div className="space-y-3.5">
            {roleSkills.map((skill) => {
              const val = ratings[skill] ?? 50;
              return (
                <div key={skill} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">{skill}</span>
                    <span className="text-indigo-600">{val}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={val}
                    onChange={(e) =>
                      setRatings((prev) => ({ ...prev, [skill]: Number(e.target.value) }))
                    }
                    className="h-2 w-full cursor-pointer accent-indigo-600"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> Profile saved
            </span>
          )}
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
