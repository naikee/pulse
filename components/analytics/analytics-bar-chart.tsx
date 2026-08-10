"use client";

interface SeriesPoint {
  date: string;
  [key: string]: number | string;
}

interface AnalyticsBarChartProps {
  data: SeriesPoint[];
  keys: string[];
  labels?: Record<string, string>;
  colors?: string[];
  height?: number;
}

const DEFAULT_COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function AnalyticsBarChart({
  data,
  keys,
  labels,
  colors = DEFAULT_COLORS,
  height = 180,
}: AnalyticsBarChartProps) {
  const values = data.flatMap((d) => keys.map((k) => Number(d[k]) || 0));
  const max = Math.max(1, ...values);
  const bottom = 18;
  const top = 8;
  const chartH = height - bottom - top;
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const step = data.length > 0 ? 100 / data.length : 100;
  const barGap = 0.5;
  const groupPad = step * 0.15;
  const barWidth = (step - groupPad * 2 - barGap * (keys.length - 1)) / keys.length;

  return (
    <div>
      <svg
        viewBox={`0 0 100 ${height}`}
        className="h-full w-full"
        role="img"
        aria-label="Analytics bar chart"
        preserveAspectRatio="none"
      >
        {data.map((d, i) => {
          const groupX = i * step + groupPad / 2;
          return keys.map((k, ki) => {
            const v = Number(d[k]) || 0;
            const barH = (v / max) * chartH;
            const x = groupX + ki * (barWidth + barGap);
            const y = top + chartH - barH;
            return (
              <rect
                key={`${d.date}-${k}`}
                x={x}
                y={y}
                width={Math.max(barWidth, 0.4)}
                height={Math.max(barH, 0.2)}
                fill={colors[ki % colors.length]}
                rx={0.4}
              >
                <title>
                  {labels?.[k] ?? k} on {d.date}: {v}
                </title>
              </rect>
            );
          });
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <span key={d.date}>{formatShortDate(d.date)}</span>
          ) : (
            <span key={d.date} aria-hidden="true" />
          )
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {keys.map((k, i) => (
          <span key={k} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: colors[i % colors.length] }}
              aria-hidden="true"
            />
            {labels?.[k] ?? k}
          </span>
        ))}
      </div>
    </div>
  );
}
