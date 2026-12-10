import { useEffect, useRef, useState } from 'react';
import { formatRupiah, isPrivacyMaskEnabled } from '../lib/constants';

interface AnimatedRupiahProps {
  value: number;
  prefix?: string;
  className?: string;
}

export function AnimatedRupiah({ value, prefix = '', className = '' }: AnimatedRupiahProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || isPrivacyMaskEnabled()) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const diff = value - startValue;
    if (diff === 0) return;

    const duration = 380;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + diff * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const rendered = isPrivacyMaskEnabled()
    ? formatRupiah(value)
    : `${prefix}${formatRupiah(displayValue)}`;

  return <span className={`tabular-nums ${className}`}>{rendered}</span>;
}
