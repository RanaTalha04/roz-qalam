interface Series {
  label: string;
  color: string;
  values: number[];
}

/** A small, plain bar chart in SVG. A table with the same numbers is given for screen readers. */
export function BarChart({ title, labels, series, format = (n) => String(n) }: { title: string; labels: string[]; series: Series[]; format?: (n: number) => string }) {
  const W = 320;
  const H = 140;
  const pad = { l: 4, r: 4, t: 14, b: 20 };
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const groupW = (W - pad.l - pad.r) / labels.length;
  const barW = Math.min(18, (groupW - 6) / series.length);
  return (
    <figure style={{ margin: '0 0 12px' }}>
      <figcaption className="label">{title}</figcaption>
      {series.length > 1 && (
        <div className="row small" aria-hidden="true">
          {series.map((s) => (
            <span key={s.label} className="row" style={{ gap: 4 }}>
              <span style={{ width: 12, height: 12, background: s.color, borderRadius: 3, display: 'inline-block' }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--rule)" />
        {labels.map((lab, i) => {
          const x0 = pad.l + i * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={lab + i}>
              {series.map((s, j) => {
                const v = s.values[i] ?? 0;
                const h = ((H - pad.t - pad.b) * v) / max;
                return (
                  <g key={s.label}>
                    <rect x={x0 + j * barW} y={H - pad.b - h} width={barW - 2} height={h} rx={2} fill={s.color} />
                    {v > 0 && series.length === 1 && (
                      <text x={x0 + j * barW + (barW - 2) / 2} y={H - pad.b - h - 3} textAnchor="middle">
                        {format(v)}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={pad.l + i * groupW + groupW / 2} y={H - 6} textAnchor="middle">
                {lab}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Day</th>
            {series.map((s) => (
              <th key={s.label}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((lab, i) => (
            <tr key={lab + i}>
              <td>{lab}</td>
              {series.map((s) => (
                <td key={s.label}>{format(s.values[i] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
