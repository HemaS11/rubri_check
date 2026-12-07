import { animate } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
}

export function CountUpNumber({
  value,
  decimals = 0,
  suffix = '',
}: CountUpNumberProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousRef = useRef(0);

  useEffect(() => {
    const start = previousRef.current;
    const controls = animate(start, value, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(latest);
      },
      onComplete: () => {
        previousRef.current = value;
      },
    });
    return () => controls.stop();
  }, [value]);

  const formatted =
    decimals > 0
      ? displayValue.toFixed(decimals)
      : Math.round(displayValue).toString();

  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
