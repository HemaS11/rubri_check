import { motion } from 'framer-motion';

interface ScoreRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  tone?: 'mocha' | 'blush' | 'champagne' | 'warning';
}

export function ScoreRing({
  value,
  max = 5,
  size = 112,
  strokeWidth = 10,
  label,
  tone = 'mocha',
}: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const targetOffset = circumference * (1 - ratio);

  const strokeColor =
    tone === 'warning'
      ? '#5A3E36'
      : tone === 'champagne'
        ? '#F0DD9D'
        : tone === 'blush'
          ? '#F4C3C4'
          : '#5A3E36';

  const formattedValue = Number.isInteger(value) ? `${value}` : value.toFixed(1);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${formattedValue} out of ${max}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EBD5D0"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-heading text-2xl font-semibold leading-none text-mocha tabular-nums">
          {formattedValue}
          <span className="text-sm font-medium text-mocha-muted">/{max}</span>
        </span>
        {label && (
          <span className="mt-1 text-[10px] font-semibold tracking-[0.08em] text-mocha-muted uppercase">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
