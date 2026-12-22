import { useEffect, useState, useCallback } from 'react';
import {
  MessageSquareCode,
  Sparkles,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SkillPicker from '../components/SkillPicker.jsx';

export default function InterviewsPage() {
  const { user, catalog } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [active, setActive] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [focusSkills, setFocusSkills] = useState([]);
  const [difficulty, setDifficulty] = useState('Medium');
  const [count, setCount] = useState(4);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  const roleSkills =
    catalog.roles.find((r) => r.id === user?.targetRole)?.skills.map((s) => s.name) ||
    catalog.skills;

  const loadInterviews = useCallback(async () => {
    try {
      const { data } = await api.get('/interviews');
      setInterviews(data.interviews);
      if (data.interviews.length && !active) {
        const first = data.interviews[0];
        setActive(first);
        setAnswers(first.questions.map((q) => q.answer || ''));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    loadInterviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectSession = (session) => {
    setActive(session);
    setAnswers(session.questions.map((q) => q.answer || ''));
    setError('');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      const { data } = await api.post('/interviews/generate', {
        focusSkills,
        difficulty,
        count: Number(count),
      });
      setInterviews((prev) => [data.interview, ...prev]);
      selectSession(data.interview);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluate = async () => {
    if (!active) return;
    setEvaluating(true);
    setError('');
    try {
      const { data } = await api.post(`/interviews/${active._id}/evaluate`, { answers });
      setInterviews((prev) =>
        prev.map((iv) => (iv._id === data.interview._id ? data.interview : iv))
      );
      setActive(data.interview);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setEvaluating(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/interviews/${id}`);
      const nextList = interviews.filter((iv) => iv._id !== id);
      setInterviews(nextList);
      if (active?._id === id) {
        const nextActive = nextList[0] || null;
        setActive(nextActive);
        setAnswers(nextActive ? nextActive.questions.map((q) => q.answer || '') : []);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading interview coach..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI Mock Interview Coach</h1>
        <p className="mt-1 text-sm text-slate-500">
          Tailored to your target role &amp;{' '}
          <strong className="text-indigo-600">
            {catalog.companyTiers?.find((t) => t.id === (user?.companyTier || 'product'))?.label ||
              'Product Company'}
          </strong>{' '}
          bar. Submit answers for Gemini scoring &amp; feedback.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Generator Card */}
      <form onSubmit={handleGenerate} className="card space-y-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-slate-900">Start New Mock Interview</h2>
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="input-field w-auto py-2"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
            <select
              className="input-field w-auto py-2"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            >
              <option value={3}>3 questions</option>
              <option value={4}>4 questions</option>
              <option value={5}>5 questions</option>
            </select>
            <button type="submit" disabled={generating} className="btn-primary">
              <Sparkles className="h-4 w-4" />
              {generating ? 'Generating...' : 'Generate Session'}
            </button>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-slate-600">
            Focus Skills (leave blank to auto-select your target role skills)
          </p>
          <SkillPicker
            available={roleSkills}
            selected={focusSkills}
            onChange={setFocusSkills}
          />
        </div>
      </form>

      {!interviews.length ? (
        <EmptyState
          icon={MessageSquareCode}
          title="No mock interviews yet"
          description="Generate your first mock interview above to practice explaining concepts and get instant feedback."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Session List */}
          <div className="space-y-2.5 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sessions ({interviews.length})
            </p>
            {interviews.map((iv) => {
              const isSelected = active?._id === iv._id;
              return (
                <div
                  key={iv._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => selectSession(iv)}
                  onKeyDown={(e) => e.key === 'Enter' && selectSession(iv)}
                  className={`card p-4 transition ${
                    isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/15' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{iv.targetRole}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {iv.difficulty} · {iv.questions.length} Qs ·{' '}
                        {new Date(iv.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(iv._id);
                      }}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete interview"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        iv.status === 'Evaluated'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {iv.status}
                    </span>
                    {typeof iv.overallScore === 'number' && (
                      <span className="text-sm font-extrabold text-indigo-600">
                        {iv.overallScore}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Session */}
          <div className="space-y-4 lg:col-span-8">
            {active && (
              <>
                <div className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{active.targetRole}</h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {active.difficulty}
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                          {active.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                        </span>
                      </div>
                    </div>
                    {typeof active.overallScore === 'number' && (
                      <div className="text-right">
                        <p className="text-xs font-medium text-slate-500">Overall Score</p>
                        <p className="text-3xl font-extrabold text-indigo-600">
                          {active.overallScore}%
                        </p>
                      </div>
                    )}
                  </div>
                  {active.overallFeedback && (
                    <p className="mt-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
                      {active.overallFeedback}
                    </p>
                  )}
                </div>

                {active.questions.map((q, idx) => (
                  <div key={idx} className="card space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                          Question {idx + 1} · {q.skill}
                        </span>
                        <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-900">
                          {q.prompt}
                        </p>
                      </div>
                      {typeof q.score === 'number' && (
                        <span
                          className={`shrink-0 rounded-xl px-2.5 py-1 text-sm font-bold ${
                            q.score >= 75
                              ? 'bg-emerald-50 text-emerald-700'
                              : q.score >= 50
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {q.score}%
                        </span>
                      )}
                    </div>

                    <textarea
                      rows={3}
                      className="input-field"
                      placeholder="Write your structured answer here (concept + example + trade-offs)..."
                      value={answers[idx] ?? ''}
                      onChange={(e) => {
                        const copy = [...answers];
                        copy[idx] = e.target.value;
                        setAnswers(copy);
                      }}
                    />

                    {q.feedback && (
                      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                        <p className="font-medium text-slate-800">{q.feedback}</p>
                        {q.strengths?.length > 0 && (
                          <p className="flex items-start gap-1.5 text-emerald-700">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              <strong>Strength:</strong> {q.strengths.join(' ')}
                            </span>
                          </p>
                        )}
                        {q.improvements?.length > 0 && (
                          <p className="flex items-start gap-1.5 text-amber-700">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              <strong>Improve:</strong> {q.improvements.join(' ')}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    onClick={handleEvaluate}
                    disabled={evaluating}
                    className="btn-primary"
                  >
                    <Send className="h-4 w-4" />
                    {evaluating
                      ? 'Evaluating Answers...'
                      : active.status === 'Evaluated'
                      ? 'Re-evaluate Answers'
                      : 'Submit & Evaluate'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
