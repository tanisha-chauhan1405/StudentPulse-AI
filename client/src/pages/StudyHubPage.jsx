import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Youtube,
  FileCode2,
  FlaskConical,
  Sparkles,
  MessageCircleQuestion,
  ExternalLink,
  Search,
  Send,
  Plus,
  Trash2,
  Code2,
  AlertTriangle,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/api.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import EmptyState from '../components/EmptyState.jsx';

const RESOURCE_TYPES = ['All', 'YouTube', 'MDN & Docs', 'Practice'];
const STARTER_DOUBTS = [
  { skill: 'JavaScript', q: 'Explain async/await vs Promises with an example' },
  { skill: 'MongoDB / Databases', q: 'When should I embed vs reference documents in MongoDB?' },
  { skill: 'React', q: 'How do useState and useEffect prevent infinite re-renders?' },
  { skill: 'Node.js & Express', q: 'How does JWT authentication middleware work in Express?' },
];

export default function StudyHubPage() {
  const [searchParams] = useSearchParams();
  const initialSkill = searchParams.get('skill') || 'All';
  const initialTab = searchParams.get('tab') || 'resources';

  const [tab, setTab] = useState(initialTab);
  const [error, setError] = useState('');

  // Curated resources state
  const [resources, setResources] = useState([]);
  const [prioritySkills, setPrioritySkills] = useState([]);
  const [skills, setSkills] = useState([]);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [skillFilter, setSkillFilter] = useState(initialSkill);
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingResources, setLoadingResources] = useState(true);

  // AI Study Guides state
  const [guides, setGuides] = useState([]);
  const [activeGuide, setActiveGuide] = useState(null);
  const [guideSkill, setGuideSkill] = useState(initialSkill !== 'All' ? initialSkill : 'JavaScript');
  const [guideLevel, setGuideLevel] = useState('Intermediate');
  const [generatingGuide, setGeneratingGuide] = useState(false);

  // AI Doubt Solver state
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [doubtSkill, setDoubtSkill] = useState(initialSkill !== 'All' ? initialSkill : 'JavaScript');
  const [doubtInput, setDoubtInput] = useState('');
  const [asking, setAsking] = useState(false);

  // Inline Q&A inside active Study Guide
  const [guideQuestion, setGuideQuestion] = useState('');
  const [guideAsking, setGuideAsking] = useState(false);
  const [guideSession, setGuideSession] = useState(null);

  const loadResources = useCallback(async () => {
    setLoadingResources(true);
    try {
      const { data } = await api.get('/study/resources', {
        params: { skill: skillFilter, type: typeFilter, q: searchQuery },
      });
      setResources(data.resources);
      setPrioritySkills(data.prioritySkills || []);
      setSkills(data.skills || []);
      setGeminiEnabled(Boolean(data.geminiEnabled));
      if (data.prioritySkills?.length && initialSkill === 'All') {
        setGuideSkill((prev) => (prev === 'JavaScript' ? data.prioritySkills[0] : prev));
        setDoubtSkill((prev) => (prev === 'JavaScript' ? data.prioritySkills[0] : prev));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingResources(false);
    }
  }, [skillFilter, typeFilter, searchQuery, initialSkill]);

  const loadGuides = useCallback(async () => {
    try {
      const { data } = await api.get('/study/guides');
      setGuides(data.guides);
      if (data.guides.length && !activeGuide) {
        setActiveGuide(data.guides[0]);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDoubts = useCallback(async () => {
    try {
      const { data } = await api.get('/study/doubts');
      setSessions(data.sessions);
      if (data.sessions.length && !activeSession) {
        setActiveSession(data.sessions[0]);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    loadGuides();
    loadDoubts();
  }, [loadGuides, loadDoubts]);

  const handleGenerateGuide = async (targetSkill = guideSkill, level = guideLevel) => {
    setGeneratingGuide(true);
    setError('');
    setTab('guides');
    try {
      const { data } = await api.post('/study/guides/generate', {
        skill: targetSkill,
        level,
      });
      setGuides((prev) => [data.guide, ...prev]);
      setActiveGuide(data.guide);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGeneratingGuide(false);
    }
  };

  const handleDeleteGuide = async (id) => {
    try {
      await api.delete(`/study/guides/${id}`);
      const next = guides.filter((g) => g._id !== id);
      setGuides(next);
      if (activeGuide?._id === id) setActiveGuide(next[0] || null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAskDoubt = async (questionText, forcedSkill) => {
    const q = (questionText ?? doubtInput).trim();
    if (!q) return;
    setAsking(true);
    setError('');
    try {
      const { data } = await api.post('/study/doubts/ask', {
        sessionId: activeSession?._id,
        skill: forcedSkill || doubtSkill,
        question: q,
      });
      setDoubtInput('');
      setActiveSession(data.session);
      setSessions((prev) => {
        const exists = prev.some((s) => s._id === data.session._id);
        return exists
          ? [data.session, ...prev.filter((s) => s._id !== data.session._id)]
          : [data.session, ...prev];
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAsking(false);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await api.delete(`/study/doubts/${id}`);
      const next = sessions.filter((s) => s._id !== id);
      setSessions(next);
      if (activeSession?._id === id) setActiveSession(next[0] || null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAskInGuide = async (questionText) => {
    const q = (questionText ?? guideQuestion).trim();
    if (!q || !activeGuide) return;
    setGuideAsking(true);
    setError('');
    try {
      const { data } = await api.post('/study/doubts/ask', {
        sessionId: guideSession?._id,
        skill: activeGuide.skill,
        question: q,
      });
      setGuideQuestion('');
      setGuideSession(data.session);
      setSessions((prev) => {
        const exists = prev.some((s) => s._id === data.session._id);
        return exists
          ? [data.session, ...prev.filter((s) => s._id !== data.session._id)]
          : [data.session, ...prev];
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGuideAsking(false);
    }
  };

  const typeMeta = (type) => {
    if (type === 'YouTube') {
      return { icon: Youtube, badge: 'bg-rose-50 text-rose-700', accent: 'text-rose-600' };
    }
    if (type === 'Practice') {
      return { icon: FlaskConical, badge: 'bg-emerald-50 text-emerald-700', accent: 'text-emerald-600' };
    }
    return { icon: FileCode2, badge: 'bg-sky-50 text-sky-700', accent: 'text-sky-600' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Study Hub &amp; AI Doubt Solver
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Curated YouTube tutorials, MDN &amp; official docs, AI-generated study guides, and instant doubt resolution.
          </p>
        </div>
        <span
          className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            geminiEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${geminiEnabled ? 'bg-emerald-500' : 'bg-amber-500'}`}
          />
          {geminiEnabled ? 'Gemini AI Live' : 'AI Heuristic Mode'}
        </span>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'resources', label: 'Resources Library', icon: BookOpen },
          { id: 'guides', label: 'AI Study Guides', icon: Sparkles },
          { id: 'doubts', label: 'AI Doubt Solver', icon: MessageCircleQuestion },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* ---------------- TAB 1: RESOURCES LIBRARY ---------------- */}
      {tab === 'resources' && (
        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  className="input-field pl-10"
                  placeholder="Search YouTube, MDN, React, MongoDB..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="md:col-span-4">
                <select
                  className="input-field"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value)}
                >
                  <option value="All">All Skills</option>
                  {skills.map((s) => (
                    <option key={s} value={s}>
                      {s} {prioritySkills.includes(s) ? '★ (Priority Gap)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-1.5 overflow-x-auto md:col-span-3">
                <select
                  className="input-field"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'All' ? 'All Resource Types' : t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {prioritySkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-amber-700">Priority Gaps:</span>
                <button
                  type="button"
                  onClick={() => setSkillFilter('All')}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    skillFilter === 'All'
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All
                </button>
                {prioritySkills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setSkillFilter(sk)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      skillFilter === sk
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    ★ {sk}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loadingResources ? (
            <LoadingSpinner label="Loading study materials..." />
          ) : !resources.length ? (
            <EmptyState
              icon={BookOpen}
              title="No matching resources found"
              description="Try clearing a filter or generate a custom AI Study Guide for your topic."
              action={
                <button
                  type="button"
                  onClick={() => handleGenerateGuide(skillFilter !== 'All' ? skillFilter : 'JavaScript')}
                  className="btn-primary"
                >
                  <Sparkles className="h-4 w-4" /> Generate AI Guide
                </button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {resources.map((res) => {
                const meta = typeMeta(res.type);
                const Icon = meta.icon;
                return (
                  <div key={res.id} className="card flex flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {res.type}
                        </span>
                        {res.isPriorityGap && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                            Priority Gap
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-sm font-bold leading-snug text-slate-900">
                        {res.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-indigo-600">
                        {res.skill} · {res.level}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {res.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-[11px] text-slate-400">
                        {res.provider} · {res.duration}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleGenerateGuide(res.skill, res.level)}
                          className="rounded-lg p-1.5 text-indigo-600 transition hover:bg-indigo-50"
                          title="Generate AI study guide for this skill"
                        >
                          <Sparkles className="h-4 w-4" />
                        </button>
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: AI STUDY GUIDES ---------------- */}
      {tab === 'guides' && (
        <div className="space-y-5">
          <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Skill Topic</label>
                <select
                  className="input-field"
                  value={guideSkill}
                  onChange={(e) => setGuideSkill(e.target.value)}
                >
                  {skills.map((s) => (
                    <option key={s} value={s}>
                      {s} {prioritySkills.includes(s) ? '★' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Difficulty Level</label>
                <select
                  className="input-field"
                  value={guideLevel}
                  onChange={(e) => setGuideLevel(e.target.value)}
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={generatingGuide}
              onClick={() => handleGenerateGuide(guideSkill, guideLevel)}
              className="btn-primary shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              {generatingGuide ? 'Generating Guide...' : 'Generate AI Guide'}
            </button>
          </div>

          {!guides.length ? (
            <EmptyState
              icon={Sparkles}
              title="No AI study guides yet"
              description="Choose any skill above and generate a structured guide with key concepts, roadmap steps, code example, mini-project, and quick quiz questions."
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Saved Guides ({guides.length})
                </p>
                {guides.map((g) => (
                  <div
                    key={g._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveGuide(g);
                      setGuideSession(null);
                      setGuideQuestion('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setActiveGuide(g);
                        setGuideSession(null);
                        setGuideQuestion('');
                      }
                    }}
                    className={`card p-4 transition ${
                      activeGuide?._id === g._id
                        ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                        : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{g.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {g.skill} · {g.level}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteGuide(g._id);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete guide"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-8">
                {activeGuide && (
                  <div className="card space-y-5 p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {activeGuide.skill} · {activeGuide.level}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {activeGuide.source === 'gemini' ? 'Powered by Gemini' : 'Built-in Heuristic'}
                        </span>
                      </div>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">{activeGuide.title}</h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {activeGuide.overview}
                      </p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Key Concepts
                        </h3>
                        <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                          {activeGuide.keyConcepts.map((c, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                          <Compass className="h-3.5 w-3.5 text-indigo-600" /> Study Steps
                        </h3>
                        <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
                          {activeGuide.roadmapSteps.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    {activeGuide.codeExample && (
                      <div>
                        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                          <Code2 className="h-4 w-4 text-indigo-600" /> Practical Code Pattern
                        </h3>
                        <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-indigo-100">
                          <code>{activeGuide.codeExample}</code>
                        </pre>
                      </div>
                    )}

                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                        Mini Project Challenge
                      </h3>
                      <p className="mt-1 text-sm text-emerald-950">{activeGuide.miniProject}</p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> Common Mistakes
                        </h3>
                        <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-700">
                          {activeGuide.commonMistakes.map((m, i) => (
                            <li key={i}>• {m}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                          Self-Check Questions (click to ask AI)
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                          {activeGuide.selfCheckQuestions.map((q, i) => (
                            <li key={i}>
                              <button
                                type="button"
                                disabled={guideAsking}
                                onClick={() => handleAskInGuide(q)}
                                className="text-left text-indigo-700 hover:underline disabled:opacity-60"
                              >
                                ? {q}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Inline Ask AI Follow-Up Box */}
                    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-800">
                        <MessageCircleQuestion className="h-4 w-4" /> Ask AI About This Guide
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Have a doubt on any concept, code snippet, or self-check question above? Ask right here.
                      </p>

                      {guideSession?.messages?.length > 0 && (
                        <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
                          {guideSession.messages.map((msg, i) => (
                            <div
                              key={i}
                              className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                msg.role === 'user'
                                  ? 'ml-8 bg-indigo-600 text-white'
                                  : 'mr-4 border border-slate-200 bg-white text-slate-800'
                              }`}
                            >
                              <p className="whitespace-pre-line">{msg.content}</p>
                              {msg.codeSnippet && (
                                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-indigo-100">
                                  <code>{msg.codeSnippet}</code>
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAskInGuide();
                        }}
                        className="mt-3 flex items-center gap-2"
                      >
                        <input
                          className="input-field flex-1 bg-white"
                          placeholder={`Ask anything about ${activeGuide.skill}...`}
                          value={guideQuestion}
                          onChange={(e) => setGuideQuestion(e.target.value)}
                          disabled={guideAsking}
                        />
                        <button
                          type="submit"
                          disabled={guideAsking || !guideQuestion.trim()}
                          className="btn-primary shrink-0"
                        >
                          <Send className="h-4 w-4" />
                          {guideAsking ? 'Asking...' : 'Ask AI'}
                        </button>
                      </form>
                    </div>

                    {activeGuide.recommendedSearches?.length > 0 && (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                          Jump Straight to External Material
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {activeGuide.recommendedSearches.map((r, i) => {
                            const meta = typeMeta(r.type);
                            const Icon = meta.icon;
                            return (
                              <a
                                key={i}
                                href={r.queryOrUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition hover:opacity-85 ${meta.badge}`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {r.label}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: AI DOUBT SOLVER ---------------- */}
      {tab === 'doubts' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Conversation History Sidebar */}
          <div className="space-y-3 lg:col-span-4">
            <button
              type="button"
              onClick={() => setActiveSession(null)}
              className="btn-secondary w-full"
            >
              <Plus className="h-4 w-4" /> New Doubt Chat
            </button>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                History ({sessions.length})
              </p>
              {!sessions.length ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  Your saved doubt chats will appear here.
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveSession(s)}
                    onKeyDown={(e) => e.key === 'Enter' && setActiveSession(s)}
                    className={`card p-3.5 transition ${
                      activeSession?._id === s._id
                        ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                        : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{s.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {s.skill} · {s.messages.length} msgs
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSession(s._id);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete doubt chat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Chat Area */}
          <div className="card flex min-h-[520px] flex-col lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {activeSession ? activeSession.title : 'Ask Pathfinder Anything'}
                </h2>
                <p className="text-xs text-slate-500">
                  Instant explanations, code examples &amp; follow-up suggestions.
                </p>
              </div>
              <select
                className="input-field w-auto py-1.5 text-xs"
                value={doubtSkill}
                onChange={(e) => setDoubtSkill(e.target.value)}
              >
                <option value="General">General</option>
                {skills.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!activeSession?.messages?.length ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <MessageCircleQuestion className="h-6 w-6" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    Stuck on a concept or bug?
                  </h3>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    Type your question below or try one of these common student doubts:
                  </p>
                  <div className="mt-5 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                    {STARTER_DOUBTS.map((item) => (
                      <button
                        key={item.q}
                        type="button"
                        onClick={() => {
                          setDoubtSkill(item.skill);
                          handleAskDoubt(item.q, item.skill);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/60"
                      >
                        <span className="block text-[10px] font-bold uppercase tracking-wide text-indigo-600">
                          {item.skill}
                        </span>
                        <span className="mt-0.5 block">{item.q}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeSession.messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.content}</p>

                      {msg.codeSnippet && (
                        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-indigo-100">
                          <code>{msg.codeSnippet}</code>
                        </pre>
                      )}

                      {msg.source && (
                        <span className="mt-2 inline-block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {msg.source === 'gemini' ? 'Gemini AI' : 'Built-in Heuristic'}
                        </span>
                      )}
                    </div>

                    {msg.followUpQuestions?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.followUpQuestions.map((fq, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={asking}
                            onClick={() => handleAskDoubt(fq)}
                            className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100"
                          >
                            {fq}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {asking && (
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-600">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                  Thinking through your doubt...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskDoubt();
              }}
              className="flex items-center gap-2.5 border-t border-slate-200/80 p-4"
            >
              <input
                className="input-field flex-1"
                placeholder="Ask a doubt (e.g., How does middleware error handling work in Express?)..."
                value={doubtInput}
                onChange={(e) => setDoubtInput(e.target.value)}
                disabled={asking}
              />
              <button type="submit" disabled={asking || !doubtInput.trim()} className="btn-primary shrink-0">
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
