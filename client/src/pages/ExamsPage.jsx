import { useEffect, useState, useCallback } from 'react';
import {
  GraduationCap,
  Sparkles,
  CheckCircle2,
  XCircle,
  TrendingUp,
  TrendingDown,
  Send,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function ExamsPage() {
  const { user, catalog } = useAuth();
  const [exams, setExams] = useState([]);
  const [skillProgress, setSkillProgress] = useState([]);
  const [skills, setSkills] = useState([]);
  const [activeExam, setActiveExam] = useState(null);
  const [answers, setAnswers] = useState([]);

  const [selectedSkill, setSelectedSkill] = useState('JavaScript');
  const [difficulty, setDifficulty] = useState('Medium');
  const [count, setCount] = useState(5);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const roleSkills =
    catalog.roles.find((r) => r.id === user?.targetRole)?.skills.map((s) => s.name) || [];

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/exams/history');
      setExams(data.exams || []);
      setSkillProgress(data.skillProgress || []);
      setSkills(data.skills || []);
      if (roleSkills.length && !roleSkills.includes(selectedSkill)) {
        setSelectedSkill(roleSkills[0]);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleStartExam = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      const { data } = await api.post('/exams/generate', {
        skill: selectedSkill,
        difficulty,
        count: Number(count),
      });
      setActiveExam(data.exam);
      setAnswers(new Array(data.exam.questions.length).fill(null));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    if (answers.some((a) => a === null)) {
      setError('Please answer every question before submitting.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/exams/${activeExam._id}/submit`, { answers });
      setActiveExam(data.exam);
      await loadHistory();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExam = async (id) => {
    try {
      await api.delete(`/exams/${id}`);
      setExams((prev) => prev.filter((ex) => ex._id !== id));
      if (activeExam?._id === id) setActiveExam(null);
      await loadHistory();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading skill exams & progress..." />;

  const availableSkills = roleSkills.length ? roleSkills : skills;
  const answeredCount = answers.filter((a) => a !== null).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Skill Exams &amp; Improvement
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Take timed-style MCQ exams on your target skills, review explanations, and track your improvement on the Dashboard.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Start New Exam Form */}
      {!activeExam && (
        <form onSubmit={handleStartExam} className="card p-6">
          <h2 className="text-base font-bold text-slate-900">Start a New Skill Exam</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Completed exams automatically update your Readiness Score and Dashboard progress chart.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Skill Topic</label>
              <select
                className="input-field"
                value={selectedSkill}
                onChange={(e) => setSelectedSkill(e.target.value)}
              >
                {availableSkills.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Difficulty</label>
              <select
                className="input-field"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Questions</label>
              <select
                className="input-field"
                value={count}
                onChange={(e) => setCount(e.target.value)}
              >
                <option value={3}>3 questions</option>
                <option value={5}>5 questions</option>
                <option value={8}>8 questions</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={generating} className="btn-primary">
              <Sparkles className="h-4 w-4" />
              {generating ? 'Generating Exam...' : 'Start Exam'}
            </button>
          </div>
        </form>
      )}

      {/* Active Exam View (In Progress OR Completed Review) */}
      {activeExam && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  {activeExam.skill} · {activeExam.difficulty}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {activeExam.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Question Bank'}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                {activeExam.status === 'Completed'
                  ? `Exam Result: ${activeExam.score}/${activeExam.maxScore} (${activeExam.percentage}%)`
                  : `${activeExam.skill} Exam (${answeredCount}/${activeExam.questions.length} answered)`}
              </h2>
            </div>

            {activeExam.status === 'Completed' ? (
              <div className="flex flex-wrap items-center gap-3">
                {activeExam.improvementDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      activeExam.improvementDelta >= 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {activeExam.improvementDelta >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    {activeExam.improvementDelta >= 0 ? '+' : ''}
                    {activeExam.improvementDelta}% vs previous ({activeExam.previousPercentage}%)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setActiveExam(null)}
                  className="btn-secondary"
                >
                  <RotateCcw className="h-4 w-4" /> Take Another Exam
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveExam(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
            )}
          </div>

          {activeExam.questions.map((q, qIdx) => {
            const isCompleted = activeExam.status === 'Completed';
            const selected = isCompleted ? q.selectedIndex : answers[qIdx];

            return (
              <div key={qIdx} className="card space-y-3 p-5">
                <p className="text-sm font-bold text-slate-900">
                  <span className="mr-2 text-indigo-600">Q{qIdx + 1}.</span>
                  {q.prompt}
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selected === optIdx;
                    const isCorrect = isCompleted && q.correctIndex === optIdx;
                    const isWrongPicked = isCompleted && isPicked && q.correctIndex !== optIdx;

                    let cardStyle =
                      'border-slate-200 bg-white text-slate-700 hover:border-indigo-300';
                    if (!isCompleted && isPicked) {
                      cardStyle = 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20';
                    } else if (isCorrect) {
                      cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                    } else if (isWrongPicked) {
                      cardStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isCompleted}
                        onClick={() => {
                          const next = [...answers];
                          next[qIdx] = optIdx;
                          setAnswers(next);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 text-left text-xs font-medium transition ${cardStyle}`}
                      >
                        <span>
                          <strong className="mr-2">{String.fromCharCode(65 + optIdx)}.</strong>
                          {opt}
                        </span>
                        {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                        {isWrongPicked && <XCircle className="h-4 w-4 shrink-0 text-rose-600" />}
                      </button>
                    );
                  })}
                </div>

                {isCompleted && q.explanation && (
                  <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          {activeExam.status === 'In Progress' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmitExam}
                disabled={submitting}
                className="btn-primary"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Grading Exam...' : 'Submit & Check Score'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Per-Skill Improvement Summary */}
      {skillProgress.length > 0 && !activeExam && (
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900">Your Improvement by Skill</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Compares your first attempt against your latest exam score.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {skillProgress.map((sp) => (
              <div key={sp.skill} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{sp.skill}</p>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      sp.netImprovement > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : sp.netImprovement < 0
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-200/70 text-slate-700'
                    }`}
                  >
                    {sp.netImprovement > 0 ? `+${sp.netImprovement}%` : `${sp.netImprovement}%`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  Latest: <strong>{sp.latestScore}%</strong> · Best: <strong>{sp.bestScore}%</strong> ·{' '}
                  {sp.attempts} {sp.attempts === 1 ? 'attempt' : 'attempts'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Exam History */}
      {!activeExam && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">Completed Exam History</h2>
          {!exams.length ? (
            <EmptyState
              icon={GraduationCap}
              title="No exams taken yet"
              description="Choose a skill above and complete your first exam to start tracking score improvements."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {exams.map((ex) => (
                <div key={ex._id} className="card flex items-center justify-between gap-3 p-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveExam(ex)}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveExam(ex)}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{ex.skill}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {ex.difficulty}
                      </span>
                      {ex.improvementDelta !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            ex.improvementDelta >= 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {ex.improvementDelta >= 0 ? `+${ex.improvementDelta}%` : `${ex.improvementDelta}%`}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {ex.score}/{ex.maxScore} correct · {new Date(ex.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold text-indigo-600">{ex.percentage}%</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExam(ex._id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete exam"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
