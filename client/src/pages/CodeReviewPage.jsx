import { useEffect, useState, useCallback } from 'react';
import { Code2, Sparkles, AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';

const SAMPLE_CODE = `async function getStudent(id) {
  var res = await fetch('/api/students/' + id);
  var data = await res.json();
  if (data.status == 'active') {
    console.log(data);
    return data;
  }
}`;

export default function CodeReviewPage() {
  const [reviews, setReviews] = useState([]);
  const [active, setActive] = useState(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('JavaScript');
  const [focus, setFocus] = useState('Bug Check & Refactor');
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/career-lab/code-reviews');
      setReviews(data.reviews || []);
      if (data.reviews?.length && !active) {
        setActive(data.reviews[0]);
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

  const handleReview = async (e) => {
    e.preventDefault();
    setReviewing(true);
    setError('');
    try {
      const { data } = await api.post('/career-lab/code-reviews/analyze', {
        code,
        language,
        focus,
      });
      setReviews((prev) => [data.review, ...prev]);
      setActive(data.review);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setReviewing(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/career-lab/code-reviews/${id}`);
      const next = reviews.filter((r) => r._id !== id);
      setReviews(next);
      if (active?._id === id) setActive(next[0] || null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading Code Review Lab..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          AI Code Review &amp; Bug Fixer Lab
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Paste any snippet to catch bugs, security risks, and complexity issues—plus get a clean refactored version.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleReview} className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Submit Code for Review</h2>
          <button
            type="button"
            onClick={() => setCode(SAMPLE_CODE)}
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Load Sample Buggy Snippet
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Language / Stack</label>
            <select
              className="input-field"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option>JavaScript</option>
              <option>React JSX</option>
              <option>Node.js / Express</option>
              <option>MongoDB / Mongoose</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Review Focus</label>
            <select
              className="input-field"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
            >
              <option>Bug Check &amp; Refactor</option>
              <option>Security &amp; Edge Cases</option>
              <option>Time &amp; Space Complexity</option>
              <option>Clean Code &amp; Readability</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Code Snippet</label>
          <textarea
            rows={7}
            required
            className="input-field font-mono text-xs"
            placeholder="Paste your function, React component, or Express route..."
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={reviewing || code.trim().length < 10} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            {reviewing ? 'Reviewing Code...' : 'Run AI Code Review'}
          </button>
        </div>
      </form>

      {reviews.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reviews ({reviews.length})
            </p>
            {reviews.map((rev) => (
              <div
                key={rev._id}
                role="button"
                tabIndex={0}
                onClick={() => setActive(rev)}
                onKeyDown={(e) => e.key === 'Enter' && setActive(rev)}
                className={`card p-4 transition ${
                  active?._id === rev._id
                    ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                    : 'hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{rev.language}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {rev.focus} · Score {rev.qualityScore}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(rev._id);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete code review"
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
                        {active.language} · {active.focus}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {active.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{active.summary}</p>
                    {active.complexity && (
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Complexity: {active.complexity}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-medium text-slate-500">Code Quality</p>
                    <p className="text-3xl font-extrabold text-indigo-600">{active.qualityScore}%</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> Issues &amp; Findings
                  </h3>
                  {active.issues.map((iss, i) => (
                    <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            iss.severity === 'High'
                              ? 'bg-rose-100 text-rose-700'
                              : iss.severity === 'Medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {iss.severity}
                        </span>
                        <span className="font-bold text-slate-900">{iss.title}</span>
                      </div>
                      <p className="mt-1.5 text-slate-600">{iss.explanation}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
                    <Code2 className="h-4 w-4" /> Refactored Solution
                  </h3>
                  <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-emerald-100">
                    <code>{active.refactoredCode}</code>
                  </pre>
                </div>

                {active.tips?.length > 0 && (
                  <div className="rounded-xl bg-emerald-50/60 p-4">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Best Practice Tips
                    </h3>
                    <ul className="mt-2 space-y-1 text-xs text-emerald-950">
                      {active.tips.map((t, i) => (
                        <li key={i}>• {t}</li>
                      ))}
                    </ul>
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
