export default function ReadinessGauge({ score = 0, band = 'Early Stage' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const stroke =
    clamped >= 80
      ? '#10b981'
      : clamped >= 60
      ? '#4f46e5'
      : clamped >= 40
      ? '#f59e0b'
      : '#f43f5e';

  const badgeTone =
    clamped >= 80
      ? 'bg-emerald-50 text-emerald-700'
      : clamped >= 60
      ? 'bg-indigo-50 text-indigo-700'
      : clamped >= 40
      ? 'bg-amber-50 text-amber-700'
      : 'bg-rose-50 text-rose-700';

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-40 w-40">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="12"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.6s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tracking-tight text-slate-900">
            {clamped}%
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Readiness
          </span>
        </div>
      </div>
      <span className={`mt-2 rounded-full px-3 py-1 text-xs font-semibold ${badgeTone}`}>
        {band}
      </span>
    </div>
  );
}
