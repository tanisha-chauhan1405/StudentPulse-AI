import { useEffect, useState, useCallback } from 'react';
import { Sparkles, CheckSquare, Square, Clock, BookOpen } from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function ActionPlanPage() {
  const [plan, setPlan] = useState(null);
  const [hoursPerWeek, setHoursPerWeek] = useState(8);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadPlan = useCallback(async () => {
    try {
      const { data } = await api.get('/action-plans');
      setPlan(data.activePlan);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const { data } = await api.post('/action-plans/generate', {
        hoursPerWeek: Number(hoursPerWeek),
      });
      setPlan(data.plan);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const toggleTask = async (taskId, currentValue) => {
    if (!plan) return;
    try {
      const { data } = await api.patch(`/action-plans/${plan._id}/tasks/${taskId}`, {
        completed: !currentValue,
      });
      setPlan(data.plan);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading your action plan..." />;

  const allTasks = plan ? plan.weeks.flatMap((w) => w.tasks) : [];
  const completedCount = allTasks.filter((t) => t.completed).length;
  const percent = allTasks.length ? Math.round((completedCount / allTasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI 4-Week Action Plan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Personalized roadmap generated from your highest-priority skill gaps and target role.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600">
            <Clock className="h-3.5 w-3.5" />
            <input
              type="number"
              min={2}
              max={40}
              className="w-12 bg-transparent font-bold text-slate-900 focus:outline-none"
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(e.target.value)}
            />
            <span>hrs/week</span>
          </div>
          <button onClick={handleGenerate} disabled={generating} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            {generating ? 'Generating Plan...' : plan ? 'Regenerate Plan' : 'Generate Plan'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!plan ? (
        <EmptyState
          icon={Sparkles}
          title="No active action plan yet"
          description="Generate a customized 4-week study roadmap based on your current assessments, projects, and interview gaps."
          action={
            <button onClick={handleGenerate} disabled={generating} className="btn-primary">
              <Sparkles className="h-4 w-4" /> Generate 4-Week Plan
            </button>
          }
        />
      ) : (
        <>
          <div className="card p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{plan.title}</h2>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                    {plan.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{plan.summary}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-2xl font-extrabold text-indigo-600">{percent}%</p>
                <p className="text-xs text-slate-500">
                  {completedCount} of {allTasks.length} tasks done
                </p>
              </div>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {plan.weeks.map((week) => {
              const weekDone = week.tasks.filter((t) => t.completed).length;
              return (
                <div key={week.weekNumber} className="card p-5">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        Week {week.weekNumber}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-slate-900">{week.theme}</h3>
                      {week.goal && <p className="mt-0.5 text-xs text-slate-500">{week.goal}</p>}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {weekDone}/{week.tasks.length}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {week.tasks.map((task) => (
                      <button
                        key={task._id}
                        type="button"
                        onClick={() => toggleTask(task._id, task.completed)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                          task.completed
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-slate-200/80 bg-white hover:border-indigo-300'
                        }`}
                      >
                        {task.completed ? (
                          <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold ${
                              task.completed ? 'text-slate-500 line-through' : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">
                              {task.category}
                            </span>
                            <span>{task.skill}</span>
                            <span>· {task.estimatedHours}h</span>
                          </div>
                          {task.resourceHint && (
                            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
                              <BookOpen className="h-3 w-3" /> {task.resourceHint}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
