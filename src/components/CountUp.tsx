import {useEffect, useRef, useState} from 'react';

/**
 * 숫자가 촤라락 올라가며 목표값에 도착하는 표시
 * - 처음에는 0에서, 값이 바뀌면 이전 값에서 새 값으로 움직여요.
 * - 소수점이 있는 값(예: 3.4°C)은 소수 첫째 자리까지 보여줘요.
 * - '동작 줄이기' 설정이면 바로 최종값을 보여줘요.
 */
export function CountUp({
  value,
  duration = 900,
  decimals,
  className,
}: {
  value: number;
  duration?: number;
  decimals?: number;
  className?: string;
}) {
  const digits = decimals ?? (Number.isInteger(value) ? 0 : 1);
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !Number.isFinite(value)) {
      setDisplay(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    let raf = 0;
    let start = 0;
    // 처음엔 빠르게, 끝에서 천천히 멈추는 느낌
    const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
    const step = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      const next = from + (value - from) * easeOutExpo(t);
      setDisplay(next);
      fromRef.current = next;
      if (t < 1) raf = requestAnimationFrame(step);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  const factor = 10 ** digits;
  const rounded = Math.round(display * factor) / factor;
  // -0 표시 방지
  const shown = Object.is(rounded, -0) ? 0 : rounded;

  return (
    <span className={`tabular-nums ${className ?? ''}`} aria-label={`${value}`}>
      {shown.toFixed(digits)}
    </span>
  );
}
