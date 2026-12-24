/** Hand-rolled charts (CSS bars + SVG donut) — no chart library. */
export function BarChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-3 text-sm">
          <span className="w-28 shrink-0 text-slate-500">{d.label}</span>
          <div className="h-5 flex-1 rounded bg-slate-100 dark:bg-slate-800">
            <div className="h-5 rounded bg-indigo-500 transition-all" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="w-8 text-right font-medium">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

const DONUT_COLORS = ["#94a3b8", "#3b82f6", "#f59e0b", "#ef4444"];
export function DonutChart({ data }: { data: { label: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 40, circumference = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" className="h-32 w-32 -rotate-90" role="img" aria-label="Tickets by priority">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="14" className="stroke-slate-100 dark:stroke-slate-800" />
        {total > 0 && data.map((d, i) => {
          const fraction = d.value / total;
          const dash = `${fraction * circumference} ${circumference}`;
          const el = (
            <circle key={d.label} cx="50" cy="50" r={r} fill="none" strokeWidth="14"
              stroke={DONUT_COLORS[i % DONUT_COLORS.length]} strokeDasharray={dash}
              strokeDashoffset={-offset * circumference} />
          );
          offset += fraction;
          return el;
        })}
      </svg>
      <ul className="space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            {d.label}: <strong>{d.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
