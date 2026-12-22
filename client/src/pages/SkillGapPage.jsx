import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Target, CheckCircle2, BookOpen } from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import SkillGapChart from '../components/SkillGapChart.jsx';

export default function SkillGapPage() {
  const { user, catalog, updateProfile } = useAuth();
  const [readiness, setReadiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setError('');
      const { data } = await api.get('/dashboard');
      setReadiness(data.readiness);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (roleId) => {
    setSwitchingRole(true);
    setError('');
    try {
      await updateProfile({ targetRole: roleId });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSwitchingRole(false);
    }
  };

  if (loading) return <LoadingSpinner label="Calculating skill-gap matrix..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Skill-Gap Analysis</h1>
          <p className="mt-1 text-sm text-slate-500">
            Evidence combines assessments (45%), projects (30%), interviews (15%), and self-rating (10%).
          </p>
        </div>
        <div className="w-full sm:w-72">
          <label className="mb-1 block text-xs font-semibold text-slate-600">Target Career Role</label>
          <select
            className="input-field"
            disabled={switchingRole}
            value={user?.targetRole || readiness?.role?.id}
            onChange={(e) => handleRoleChange(e.target.value)}
          >
            {catalog.roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="card p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{readiness?.role?.title}</h2>
            <p className="text-xs text-slate-500">{readiness?.role?.description}</p>
          </div>
        </div>
        <SkillGapChart skills={readiness?.skillBreakdown || []} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(readiness?.skillBreakdown || []).map((skill) => {
          const pct = Math.min(100, skill.current);
          const statusColor =
            skill.status === 'Ready'
              ? 'bg-emerald-50 text-emerald-700'
              : skill.status === 'Almost There'
              ? 'bg-indigo-50 text-indigo-700'
              : skill.status === 'Needs Work'
              ? 'bg-amber-50 text-amber-700'
              : 'bg-rose-50 text-rose-700';

          return (
            <div key={skill.name} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {skill.category} · Weight {Math.round(skill.weight * 100)}%
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-slate-900">{skill.name}</h3>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColor}`}>
                  {skill.status}
                </span>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-700">Current: {skill.current}%</span>
                  <span className="text-slate-500">Target: {skill.target}%</span>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      skill.gap === 0 ? 'bg-emerald-500' : skill.gap < 20 ? 'bg-indigo-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 w-0.5 bg-slate-700"
                    style={{ left: `${skill.target}%` }}
                    title={`Target benchmark: ${skill.target}%`}
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Exam', value: skill.signals.assessment },
                  { label: 'Project', value: skill.signals.project },
                  { label: 'Interview', value: skill.signals.interview },
                  { label: 'Self', value: skill.signals.self },
                ].map((sig) => (
                  <div key={sig.label} className="rounded-lg bg-slate-50 py-1.5">
                    <p className="text-[10px] font-medium uppercase text-slate-400">{sig.label}</p>
                    <p className="text-xs font-bold text-slate-800">
                      {sig.value !== null && sig.value !== undefined ? `${sig.value}%` : '—'}
                    </p>
                  </div>
                ))}
              </div>

              {skill.gap === 0 ? (
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Meets or exceeds target benchmark
                </p>
              ) : (
                <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-2.5">
                  <Link
                    to={`/study?skill=${encodeURIComponent(skill.name)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Study {skill.name} →
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
