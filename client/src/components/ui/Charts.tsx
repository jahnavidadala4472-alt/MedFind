import { useId } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  color: string;
}

export function DonutGauge({
  value,
  max = 100,
  label,
  sublabel,
  color = '#00E5FF',
  size = 92,
}: {
  value: number;
  max?: number;
  label: string;
  sublabel?: string;
  color?: string;
  size?: number;
}) {
  const filterId = useId();
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${label}: ${Math.round(pct)}%`}
        className="shrink-0"
      >
        <defs>
          <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#00E5FF" floodOpacity="0.45" />
          </filter>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(56, 189, 248, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          filter={`url(#${filterId})`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius - strokeWidth / 2 - 1}
          fill="#050814"
          stroke="rgba(56, 189, 248, 0.25)"
          strokeWidth="1"
        />
        <text
          x="50%"
          y="50%"
          dominantBaseline="central"
          textAnchor="middle"
          className="fill-white text-sm font-bold"
        >
          {Math.round(pct)}%
        </text>
      </svg>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-white">{label}</div>
        {sublabel && <div className="mt-0.5 text-xs text-[#94A3B8]">{sublabel}</div>}
      </div>
    </div>
  );
}

export function MultiSegmentDonut({
  segments,
  centerValue,
  centerLabel,
  size = 136,
}: {
  segments: BarDatum[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const filterId = useId();
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2 - 3;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${centerLabel}: ${centerValue}`}
      className="mx-auto block shrink-0"
    >
      <defs>
        <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#A855F7" floodOpacity="0.45" />
        </filter>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius + strokeWidth / 2 + 1}
        fill="none"
        stroke="rgba(0, 229, 255, 0.22)"
        strokeWidth="1.2"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(56, 189, 248, 0.1)"
        strokeWidth={strokeWidth}
      />
      <g filter={`url(#${filterId})`}>
        {segments.map((seg) => {
          const fraction = total > 0 ? seg.value / total : 0;
          const dash = fraction * circumference;
          const offset = -cumulative * circumference;
          cumulative += fraction;
          if (seg.value <= 0) return null;
          return (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
        })}
      </g>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius - strokeWidth / 2 - 1}
        fill="#050814"
        stroke="rgba(56, 189, 248, 0.25)"
        strokeWidth="1"
      />
      <text
        x="50%"
        y="45%"
        dominantBaseline="central"
        textAnchor="middle"
        className="fill-white text-base font-bold"
      >
        {centerValue}
      </text>
      <text
        x="50%"
        y="62%"
        dominantBaseline="central"
        textAnchor="middle"
        className="fill-[#67E8F9] text-[10px] font-semibold"
      >
        {centerLabel}
      </text>
    </svg>
  );
}

export function HorizontalBarChart({
  data,
  ariaLabel,
}: {
  data: BarDatum[];
  ariaLabel: string;
}) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      {data.map((item) => {
        const widthPct = Math.round((item.value / maxVal) * 100);
        const sharePct = total > 0 ? Math.round((item.value / total) * 100) : 0;
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#E2E8F0]">{item.label}</span>
              <span className="font-semibold text-white">
                {item.value} <span className="font-normal text-[#94A3B8]">({sharePct}%)</span>
              </span>
            </div>
            {/* Exact Sample Recessed Track + Glowing Loading Fill */}
            <div className="hud-well h-3.5 w-full overflow-hidden rounded-full p-[2px]">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.max(item.value > 0 ? 6 : 0, widthPct)}%`,
                  background: `linear-gradient(90deg, #00E5FF 0%, ${item.color} 55%, #A855F7 100%)`,
                  boxShadow: '0 0 12px rgba(0, 229, 255, 0.45)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MiniColumnChart({
  values,
  labels,
  ariaLabel,
}: {
  values: number[];
  labels: string[];
  ariaLabel: string;
  barColor?: string;
}) {
  const maxVal = Math.max(1, ...values);

  return (
    <div role="img" aria-label={ariaLabel} className="flex items-end justify-between gap-2 pt-2">
      {values.map((val, idx) => {
        const heightPct = Math.max(16, Math.round((val / maxVal) * 100));
        return (
          <div key={`${labels[idx]}-${idx}`} className="flex flex-1 flex-col items-center gap-1">
            <div className="hud-well flex h-16 w-full items-end justify-center rounded-[10px] px-1 pt-1">
              <div
                className="w-full max-w-[22px] rounded-t-[6px] transition-all duration-150"
                style={{
                  height: `${heightPct}%`,
                  background: 'linear-gradient(180deg, #00E5FF 0%, #3B82F6 50%, #A855F7 100%)',
                  boxShadow: '0 0 12px rgba(0, 229, 255, 0.35)',
                }}
              />
            </div>
            <span className="text-[10px] font-medium text-[#94A3B8] truncate max-w-full">
              {labels[idx]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
