import type { PriceSnapshot } from '../types/api';

interface PriceHistoryChartProps {
  snapshots: PriceSnapshot[];
}

export function PriceHistoryChart({ snapshots }: PriceHistoryChartProps) {
  if (snapshots.length < 2) {
    return (
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3 text-xs text-[var(--text-muted)]">
        Price has stayed steady since {snapshots[0] ? new Date(snapshots[0].recordedAt).toLocaleDateString() : 'listing creation'}
      </div>
    );
  }

  const values = snapshots.map((s) => Number(s.priceUsd));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const latest = values[values.length - 1];
  const span = max - min || 1;
  const width = 360;
  const height = 96;
  const padX = 8;
  const padY = 10;

  const coords = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return { x, y, v };
  });

  const linePoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `${padX},${height - padY} ${linePoints} ${width - padX},${height - padY}`;
  const minPoint = coords.reduce((best, cur) => (cur.v < best.v ? cur : best), coords[0]);
  const lastPoint = coords[coords.length - 1];

  return (
    <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-3">
      <div className="tabular flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>Low ${min.toFixed(2)}</span>
        <span className="font-medium text-[var(--text-primary)]">Now ${latest.toFixed(2)}</span>
        <span>High ${max.toFixed(2)}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full overflow-visible">
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeDasharray="3 3"
        />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="currentColor" strokeOpacity="0.1" />
        <polygon points={areaPoints} fill="var(--accent)" fillOpacity="0.08" />
        <polyline fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={linePoints} />
        <circle cx={minPoint.x} cy={minPoint.y} r="3" fill="var(--bg-card)" stroke="var(--accent)" strokeWidth="1.75" />
        <circle cx={lastPoint.x} cy={lastPoint.y} r="3.5" fill="var(--accent)" />
      </svg>
    </div>
  );
}
