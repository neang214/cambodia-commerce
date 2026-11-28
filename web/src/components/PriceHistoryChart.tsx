import type { PriceSnapshot } from '../types/api';

interface PriceHistoryChartProps {
  snapshots: PriceSnapshot[];
}

export function PriceHistoryChart({ snapshots }: PriceHistoryChartProps) {
  if (snapshots.length < 2) {
    return (
      <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
        Price has stayed steady since {snapshots[0] ? new Date(snapshots[0].recordedAt).toLocaleDateString() : 'listing creation'}.
      </div>
    );
  }

  const values = snapshots.map((s) => Number(s.priceUsd));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 320;
  const height = 84;
  const pad = 8;

  const points = values
    .map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>Low: ${min.toFixed(2)}</span>
        <span>High: ${max.toFixed(2)}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-20 w-full overflow-visible">
        <polyline
          fill="none"
          stroke="#059669"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    </div>
  );
}
