// A plain inline SVG bar chart — no charting library — since this is
// explicitly a "basic trend chart" (product/SCREENS_AND_FLOWS.md screen 9),
// not a dashboard. One bar per week, oldest to newest.
export function WeeklyTrendChart({ weeklyCounts }: { weeklyCounts: { weekStart: string; completedCount: number }[] }) {
  const max = Math.max(1, ...weeklyCounts.map((week) => week.completedCount));
  const barWidth = 28;
  const gap = 10;
  const chartHeight = 100;
  const width = weeklyCounts.length * (barWidth + gap);

  return (
    <svg
      role="img"
      aria-label="Sessions completed per week, oldest to newest"
      viewBox={`0 0 ${width} ${chartHeight + 24}`}
      width={width}
      height={chartHeight + 24}
      className="trend-chart"
    >
      {weeklyCounts.map((week, index) => {
        const barHeight = (week.completedCount / max) * chartHeight;
        const x = index * (barWidth + gap);
        return (
          <g key={week.weekStart}>
            <rect
              x={x}
              y={chartHeight - barHeight}
              width={barWidth}
              height={Math.max(barHeight, week.completedCount > 0 ? 2 : 0)}
              className="trend-bar"
            />
            <text x={x + barWidth / 2} y={chartHeight + 14} textAnchor="middle" className="trend-label">
              {week.completedCount}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
