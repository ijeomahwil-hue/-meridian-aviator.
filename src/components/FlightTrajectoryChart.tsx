import {useId} from 'react';
import type {IndicatorRecord} from '../types/meridian';

interface FlightTrajectoryChartProps {
  indicator: IndicatorRecord | null;
  sessionActive: boolean;
}

export function FlightTrajectoryChart({
  indicator,
  sessionActive,
}: FlightTrajectoryChartProps) {
  const gradientId = useId();
  const multiplier = indicator?.multiplier ?? 1.0;

  // Map multiplier (1.05x .. 24x) into clean visual elevation inside SVG viewBox 400x160
  const normalizedHeight = indicator
    ? Math.min(1, Math.max(0.14, Math.log(multiplier) / Math.log(24)))
    : 0.12;

  const endX = indicator ? 344 : 180;
  const endY = Math.round(132 - normalizedHeight * 98);
  const ctrl1X = Math.round(endX * 0.45);
  const ctrl1Y = 132;
  const ctrl2X = Math.round(endX * 0.78);
  const ctrl2Y = Math.round(132 - normalizedHeight * 45);

  const curvePath = `M 28 132 C ${ctrl1X} ${ctrl1Y}, ${ctrl2X} ${ctrl2Y}, ${endX} ${endY}`;
  const areaPath = `${curvePath} L ${endX} 132 L 28 132 Z`;

  return (
    <div className="relative w-full rounded-2xl bg-[#0B0B0E] border border-white/8 overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-3 text-xs text-[#A1A1AA]">
        <span>Random Trajectory Demonstration</span>
        <span className="font-mono tabular-nums text-[#D4AF37]">
          {indicator ? `${indicator.durationSec.toFixed(1)}s simulated arc` : sessionActive ? 'Ready to sample' : 'Session idle'}
        </span>
      </div>

      <svg
        viewBox="0 0 400 154"
        className="w-full h-36 sm:h-44 block"
        role="img"
        aria-label={
          indicator
            ? `Simulated random trajectory reaching ${indicator.multiplier.toFixed(2)}x`
            : 'Simulated random trajectory ready state'
        }
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal telemetry grid lines */}
        <line x1="28" y1="34" x2="376" y2="34" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        <line x1="28" y1="83" x2="376" y2="83" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        <line x1="28" y1="132" x2="376" y2="132" stroke="rgba(212,175,55,0.22)" />

        {/* Baseline axis labels */}
        <text x="28" y="147" fill="#71717A" fontSize="9" fontFamily="JetBrains Mono, monospace">
          1.00x
        </text>
        <text
          x="376"
          y="147"
          textAnchor="end"
          fill="#71717A"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
        >
          {indicator ? indicator.sampleCode : 'NO SAMPLE'}
        </text>

        {indicator ? (
          <>
            <path d={areaPath} fill={`url(#${gradientId})`} />
            <path
              d={curvePath}
              fill="none"
              stroke="#F5D061"
              strokeWidth="2.75"
              strokeLinecap="round"
            />
            {/* Endpoint marker */}
            <circle cx={endX} cy={endY} r="7" fill="rgba(245, 208, 97, 0.22)" />
            <circle cx={endX} cy={endY} r="3.5" fill="#F5D061" />
          </>
        ) : (
          <path
            d="M 28 132 L 376 132"
            fill="none"
            stroke="rgba(212,175,55,0.3)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        )}
      </svg>
    </div>
  );
}
