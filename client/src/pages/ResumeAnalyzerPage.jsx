import { useEffect, useState, useCallback } from 'react';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';

const SAMPLE_RESUME = `Ananya Verma — B.Tech CSE (Sem 6)
Skills: JavaScript, React, HTML/CSS, Node.js, Express, Git
Projects:
- Campus Event Hub: Built a web app for college event discovery and registrations using React and Express.
- Study Notes API: Created backend routes with JWT login and MongoDB storage.`;

export default function ResumeAnalyzerPage() {
  const { user, catalog } = useAuth();
  const [resumes, setResumes] = useState([]);
  const [active, setActive] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [targetRole, setTargetRole] = useState(user?.targetRole || 'fullstack-developer');
  const [companyTier, setCompanyTier] = useState(user?.companyTier || 'product');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/career-lab/resumes');
      setResumes(data.resumes || []);
      if (data.resumes?.length && !active) {
        setActive(data.resumes[0]);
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

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setAnalyzing(true);
    setError('');
    try {
      const { data } = await api.post('/career-lab/resumes/analyze', {
        resumeText,
        targetRole,
        companyTier,
      });
      setResumes((prev) => [data.analysis, ...prev]);
      setActive(data.analysis);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/career-lab/resumes/${id}`);
      const next = resumes.filter((r) => r._id !== id);
      setResumes(next);
      if (active?._id === id) setActive(next[0] || null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading Resume Analyzer..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          AI Resume Analyzer &amp; Role Match
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Paste your resume text to check ATS/role keyword match, spot missing skills, and get stronger bullet-point rewrites.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleAnalyze} className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Analyze Resume</h2>
          <button
            type="button"
            onClick={() => setResumeText(SAMPLE_RESUME)}
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Load Sample Resume
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Target Role</label>
            <select
              className="input-field"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
            >
              {catalog.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Target Company Mode
            </label>
            <select
              className="input-field"
              value={companyTier}
              onChange={(e) => setCompanyTier(e.target.value)}
            >
              {(catalog.companyTiers || [
                { id: 'startup', label: 'Fast-Paced Startup' },
                { id: 'product', label: 'Product Company (FAANG / SaaS)' },
                { id: 'service', label: 'Service / Enterprise MNC' },
              ]).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Paste Resume Text (Skills, Projects, Experience)
          </label>
          <textarea
            rows={6}
            required
            className="input-field font-mono text-xs"
            placeholder="Paste your resume sections here..."
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={analyzing || resumeText.trim().length < 30} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            {analyzing ? 'Analyzing Resume...' : 'Analyze Role Match'}
          </button>
        </div>
      </form>

      {resumes.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              History ({resumes.length})
            </p>
            {resumes.map((r) => (
              <div
                key={r._id}
                role="button"
                tabIndex={0}
                onClick={() => setActive(r)}
                onKeyDown={(e) => e.key === 'Enter' && setActive(r)}
                className={`card p-4 transition ${
                  active?._id === r._id
                    ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                    : 'hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{r.targetRole}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {new Date(r.createdAt).toLocaleDateString()} · Match {r.matchScore}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(r._id);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete analysis"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8">
            {active && (
              <div className="card space-y-5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {active.targetRole}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {active.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{active.summary}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-medium text-slate-500">Role Match</p>
                    <p className="text-3xl font-extrabold text-indigo-600">{active.matchScore}%</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Matched Keywords
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {active.matchedKeywords.length ? (
                        active.matchedKeywords.map((kw, i) => (
                          <span
                            key={i}
                            className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None detected</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
                      <AlertCircle className="h-3.5 w-3.5" /> Missing Keywords
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {active.missingKeywords.length ? (
                        active.missingKeywords.map((kw, i) => (
                          <span
                            key={i}
                            className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-emerald-600">All core keywords covered!</span>
                      )}
                    </div>
                  </div>
                </div>

                {active.improvements?.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      Actionable Improvements
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                      {active.improvements.map((imp, i) => (
                        <li key={i}>• {imp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {active.bulletRewrites?.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      <FileText className="h-3.5 w-3.5 text-indigo-600" /> AI Bullet-Point Rewrites
                    </h3>
                    {active.bulletRewrites.map((b, i) => (
                      <div key={i} className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 text-xs">
                        <p className="text-slate-500 line-through">{b.original}</p>
                        <p className="flex items-start gap-1.5 font-semibold text-slate-900">
                          <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          <span>{b.improved}</span>
                        </p>
                        {b.reason && <p className="text-[11px] text-indigo-700">{b.reason}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
