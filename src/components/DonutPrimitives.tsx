import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from 'motion/react';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function formatPercentId(value: number, decimals = 1): string {
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

export function AnimatedPercent({
  value,
  decimals = 1,
  className = '',
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const diff = value - startValue;
    if (Math.abs(diff) < 0.03) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const duration = 520;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startValue + diff * eased;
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

  return (
    <span className={`tabular-nums ${className}`}>
      {formatPercentId(displayValue, decimals)}
    </span>
  );
}

interface AnimatedDonutArcProps {
  cx: number;
  cy: number;
  r: number;
  circumference: number;
  visibleLength: number;
  strokeDashoffset: number;
  color: string;
  strokeWidth: number;
  opacity: number;
  isZero: boolean;
  tabIndex?: number;
  role?: 'button';
  ariaLabel?: string;
  ariaPressed?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onClick?: () => void;
  onKeyDown?: (e: KeyboardEvent<SVGCircleElement>) => void;
}

export function AnimatedDonutArc({
  cx,
  cy,
  r,
  circumference,
  visibleLength,
  strokeDashoffset,
  color,
  strokeWidth,
  opacity,
  isZero,
  tabIndex,
  role,
  ariaLabel,
  ariaPressed,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onClick,
  onKeyDown,
}: AnimatedDonutArcProps) {
  const shouldReduceMotion = useReducedMotion();
  const circleRef = useRef<SVGCircleElement>(null);
  const lengthMv = useMotionValue(shouldReduceMotion ? visibleLength : 0);
  const offsetMv = useMotionValue(strokeDashoffset);
  const prevVisibleRef = useRef(shouldReduceMotion ? visibleLength : 0);
  const hasMountedRef = useRef(false);

  useMotionValueEvent(lengthMv, 'change', (latest) => {
    const el = circleRef.current;
    if (!el) return;
    el.setAttribute(
      'stroke-dasharray',
      `${Math.max(0, latest).toFixed(2)} ${circumference.toFixed(2)}`,
    );
  });

  useMotionValueEvent(offsetMv, 'change', (latest) => {
    const el = circleRef.current;
    if (!el) return;
    el.setAttribute('stroke-dashoffset', latest.toFixed(2));
  });

  useEffect(() => {
    const el = circleRef.current;
    if (shouldReduceMotion) {
      lengthMv.set(visibleLength);
      offsetMv.set(strokeDashoffset);
      if (el) {
        el.setAttribute(
          'stroke-dasharray',
          `${Math.max(0, visibleLength).toFixed(2)} ${circumference.toFixed(2)}`,
        );
        el.setAttribute('stroke-dashoffset', strokeDashoffset.toFixed(2));
      }
      prevVisibleRef.current = visibleLength;
      hasMountedRef.current = true;
      return;
    }

    const wasZero = prevVisibleRef.current <= 0.01;
    const isNowActive = visibleLength > 0.01;

    let offsetCtrl: ReturnType<typeof animate> | undefined;
    if (!hasMountedRef.current || (wasZero && isNowActive)) {
      // Snap starting slot when initially mounting or blooming from 0 so the slice expands cleanly in place
      offsetMv.set(strokeDashoffset);
      if (el) {
        el.setAttribute('stroke-dashoffset', strokeDashoffset.toFixed(2));
      }
    } else {
      offsetCtrl = animate(offsetMv, strokeDashoffset, {
        duration: 0.58,
        ease: EASE_OUT,
      });
    }

    const lenCtrl = animate(lengthMv, visibleLength, {
      duration: 0.58,
      ease: EASE_OUT,
    });

    prevVisibleRef.current = visibleLength;
    hasMountedRef.current = true;

    return () => {
      lenCtrl.stop();
      offsetCtrl?.stop();
    };
  }, [
    circumference,
    lengthMv,
    offsetMv,
    shouldReduceMotion,
    strokeDashoffset,
    visibleLength,
  ]);

  return (
    <motion.circle
      ref={circleRef}
      cx={cx}
      cy={cy}
      r={r}
      fill="none"
      stroke={color}
      strokeLinecap="butt"
      strokeDasharray={`${Math.max(0, lengthMv.get()).toFixed(2)} ${circumference.toFixed(2)}`}
      strokeDashoffset={offsetMv.get().toFixed(2)}
      tabIndex={tabIndex}
      role={role}
      aria-hidden={isZero ? true : undefined}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      style={{ pointerEvents: isZero ? 'none' : 'auto' }}
      className="cursor-pointer outline-none"
      initial={false}
      animate={{
        opacity,
        strokeWidth,
      }}
      transition={{
        opacity: { duration: shouldReduceMotion ? 0 : 0.28, ease: EASE_OUT },
        strokeWidth: { duration: shouldReduceMotion ? 0 : 0.16, ease: EASE_OUT },
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      onClick={onClick}
      onKeyDown={onKeyDown}
    />
  );
}
