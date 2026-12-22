import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sparkles,
  RefreshCw,
  Target,
  GraduationCap,
  MessageSquareCode,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ReadinessGauge from '../components/ReadinessGauge.jsx';
import SkillGapChart from '../components/SkillGapChart.jsx';
import StatCard from '../components/StatCard.jsx';

export default function DashboardPage() {
  const { user, catalog, updateProfile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [switchingTier, setSwitchingTier] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleGenerateInsight = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await api.post('/dashboard/insight');
      setData((prev) => ({
        ...prev,
        insight: res.data.insight,
        readiness: res.data.readiness,
      }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleCompanyTierChange = async (tierId) => {
    setSwitchingTier(true);
    setError('');
    try {
      await updateProfile({ companyTier: tierId });
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSwitchingTier(false);
    }
  };

  if (loading) return <LoadingSpinner label="Analyzing your readiness evidence..." />;

  const readiness = data?.readiness;
  const insight = data?.insight;
  const planProgress = data?.planProgress;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {readiness?.role?.title || 'Career Readiness Overview'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              data?.geminiEnabled
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                data?.geminiEnabled ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {data?.geminiEnabled ? 'Gemini AI Live' : 'AI Heuristic Mode'}
          </span>
          <button
            onClick={handleGenerateInsight}
            disabled={generating}
            className="btn-primary"
          >
            <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Refresh AI Insight'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Target Company Mode Bar */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Target Company Mode
            </p>
            <p className="text-xs text-slate-500">
              {readiness?.companyTier?.focus || 'Adjusts skill targets and mock interview bar.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(catalog.companyTiers || [
            { id: 'startup', label: 'Startup' },
            { id: 'product', label: 'Product MNC' },
            { id: 'service', label: 'Service MNC' },
          ]).map((tier) => {
            const active = (user?.companyTier || 'product') === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                disabled={switchingTier}
                onClick={() => handleCompanyTierChange(tier.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Row: Gauge + Pillar Stats */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card flex flex-col items-center justify-center p-6 lg:col-span-4">
          <ReadinessGauge
            score={readiness?.overallReadiness || 0}
            band={readiness?.readinessBand || 'Early Stage'}
          />
          <p className="mt-3 text-center text-xs text-slate-500">
            Weighted from skill mastery (45%), academics (25%), projects (15%) &amp; interviews (15%).
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <StatCard
            label="Skill Mastery"
            value={`${readiness?.pillars?.skills ?? 0}%`}
            hint={`${readiness?.skillBreakdown?.length ?? 0} benchmarked role skills`}
            icon={Target}
            tone="indigo"
          />
          <StatCard
            label="Exam Progress"
            value={
              data?.examStats?.latestScore !== null && data?.examStats?.latestScore !== undefined
                ? `${data.examStats.latestScore}%`
                : 'No exams'
            }
            hint={
              data?.examStats?.improvementDelta !== null && data?.examStats?.improvementDelta !== undefined
                ? `${data.examStats.improvementDelta >= 0 ? '+' : ''}${data.examStats.improvementDelta}% vs previous · ${data.examStats.totalExams} taken`
                : `${data?.examStats?.totalExams ?? 0} exams taken · Avg ${data?.examStats?.averageScore ?? 0}%`
            }
            icon={GraduationCap}
            tone="emerald"
          />
          <StatCard
            label="Interview Readiness"
            value={`${readiness?.pillars?.interviews ?? 0}%`}
            hint={`${readiness?.counts?.evaluatedInterviews ?? 0} evaluated mock sessions`}
            icon={MessageSquareCode}
            tone="sky"
          />
          <StatCard
            label="Action Plan Progress"
            value={planProgress ? `${planProgress.percent}%` : 'No plan'}
            hint={
              planProgress
                ? `${planProgress.completedTasks}/${planProgress.totalTasks} roadmap tasks done`
                : 'Generate your 4-week Gemini roadmap'
            }
            icon={Sparkles}
            tone="amber"
          />
        </div>
      </div>

      {/* AI Insight Banner */}
      <div className="card border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">AI Readiness Explanation</h2>
                {insight?.source && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200">
                    {insight.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {insight?.summary ||
                  'Click "Refresh AI Insight" to generate a personalized explanation of your strengths, gaps, and next steps based on your logged evidence.'}
              </p>
            </div>
          </div>
          <Link to="/action-plan" className="btn-secondary shrink-0">
            View Action Plan
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {insight && (
          <div className="mt-5 grid gap-4 border-t border-indigo-100 pt-4 md:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Key Strengths
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {(insight.topStrengths || []).map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> Priority Gaps
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {(insight.priorityGaps || []).map((g, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Charts Row: Skill Benchmark + Exam Improvement Trend */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Skill Benchmark vs. Target</h2>
              <p className="text-xs text-slate-500">Current readiness score compared to role benchmark</p>
            </div>
            <Link to="/skill-gaps" className="text-xs font-semibold text-indigo-600 hover:underline">
              Details →
            </Link>
          </div>
          <SkillGapChart skills={readiness?.skillBreakdown || []} />
        </div>

        <div className="card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Exam Progress &amp; Trend</h2>
              <p className="text-xs text-slate-500">Score improvement across your skill exams</p>
            </div>
            <Link to="/exams" className="text-xs font-semibold text-indigo-600 hover:underline">
              Take Exam →
            </Link>
          </div>
          {data?.examTrend?.length ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.examTrend} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
                  <defs>
                    <linearGradient id="examGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    name="Exam Score %"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#examGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-center text-sm text-slate-500">
              <p>Complete your first skill exam to track improvement here.</p>
              <Link to="/exams" className="btn-primary">
                Take First Exam
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Priority Gaps Table */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-slate-900">Top Priority Skills to Improve Next</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Ranked by weighted impact (gap size × importance for {readiness?.role?.title}).
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Skill</th>
                <th className="py-2.5 pr-4 font-semibold">Current</th>
                <th className="py-2.5 pr-4 font-semibold">Target</th>
                <th className="py-2.5 pr-4 font-semibold">Gap</th>
                <th className="py-2.5 pr-4 font-semibold">Evidence</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(readiness?.topGaps?.length ? readiness.topGaps : readiness?.skillBreakdown || []).map(
                (s) => (
                  <tr key={s.name}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-3 pr-4 text-slate-700">{s.current}%</td>
                    <td className="py-3 pr-4 text-slate-500">{s.target}%</td>
                    <td className="py-3 pr-4 font-semibold text-rose-600">
                      {s.gap > 0 ? `-${s.gap}%` : '0%'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {s.confidence} ({s.evidenceCount})
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.status === 'Ready'
                            ? 'bg-emerald-50 text-emerald-700'
                            : s.status === 'Almost There'
                            ? 'bg-indigo-50 text-indigo-700'
                            : s.status === 'Needs Work'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
