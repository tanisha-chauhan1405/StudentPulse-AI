import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Sparkles, Target, MessageSquareCode, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/api.js';

export default function AuthPage() {
  const { login, register, catalog } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college: '',
    branch: 'Computer Science',
    semester: 4,
    targetRole: 'fullstack-developer',
  });

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({ ...form, semester: Number(form.semester) });
      }
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setMode('login');
    setForm((prev) => ({ ...prev, email: 'demo@pathfinder.ai', password: 'password123' }));
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-2">
      {/* Left Hero Panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold leading-none">Pathfinder</p>
            <p className="mt-1 text-xs text-indigo-100">MERN + Gemini Career Readiness Platform</p>
          </div>
        </div>

        <div className="max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Turn assessments, projects &amp; interviews into a clear career plan.
          </h1>
          <p className="mt-4 text-base text-indigo-100">
            Evidence-driven skill-gap analysis powered by JavaScript scoring and Google Gemini AI—built for college students preparing for placements.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            {[
              { icon: Target, title: 'Skill-Gap Engine', text: 'Weighted scoring across real evidence' },
              { icon: Sparkles, title: 'Gemini Roadmaps', text: 'Personalized 4-week study checklists' },
              { icon: MessageSquareCode, title: 'Mock Interviews', text: 'Role-specific Q&A with instant grading' },
              { icon: ShieldCheck, title: 'Fair & Audited', text: 'Built-in bias parity & benchmarks' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <Icon className="h-5 w-5 text-indigo-200" />
                  <p className="mt-2.5 text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs text-indigo-100/90">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-indigo-200">
          Zero-bias scoring · Evidence-only insights · Pure JavaScript MERN + Gemini
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-base font-bold text-slate-900">Pathfinder</span>
          </div>

          <div className="card p-7 sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'login'
                ? 'Sign in to view your readiness dashboard and AI action plan.'
                : 'Start tracking your skills, projects, and interview readiness.'}
            </p>

            <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`rounded-lg py-2 transition ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`rounded-lg py-2 transition ${mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    className="input-field"
                    type="text"
                    required
                    placeholder="e.g. Ananya Verma"
                    value={form.name}
                    onChange={handleChange('name')}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  className="input-field"
                  type="email"
                  required
                  placeholder="you@college.edu"
                  value={form.email}
                  onChange={handleChange('email')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                <input
                  className="input-field"
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={handleChange('password')}
                />
              </div>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Branch</label>
                      <input
                        className="input-field"
                        type="text"
                        placeholder="CSE / IT / ECE"
                        value={form.branch}
                        onChange={handleChange('branch')}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Semester</label>
                      <input
                        className="input-field"
                        type="number"
                        min={1}
                        max={10}
                        value={form.semester}
                        onChange={handleChange('semester')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Target Career Role</label>
                    <select
                      className="input-field"
                      value={form.targetRole}
                      onChange={handleChange('targetRole')}
                    >
                      {(catalog.roles.length
                        ? catalog.roles
                        : [{ id: 'fullstack-developer', title: 'Full-Stack Web Developer' }]
                      ).map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in to Pathfinder'
                  : 'Create Student Account'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-800">
                <div className="flex items-center justify-between gap-2">
                  <span>Seeded demo account: <strong>demo@pathfinder.ai</strong> / <strong>password123</strong></span>
                  <button
                    type="button"
                    onClick={fillDemo}
                    className="shrink-0 font-semibold text-indigo-700 underline hover:text-indigo-900"
                  >
                    Autofill
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
