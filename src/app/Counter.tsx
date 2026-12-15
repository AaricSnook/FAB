import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that eases from its last value (zero on first render) to `value`. */
export function Counter({ value, decimals = 0, duration = 1400, delay = 0, className = 'counter' }: { value: number; decimals?: number; duration?: number; delay?: number; className?: string }) {
  const [n, setN] = useState(reduced() ? value : 0);
  const from = useRef(n);
  useEffect(() => {
    if (reduced()) {
      setN(value);
      from.current = value;
      return;
    }
    let raf = 0;
    const a = from.current;
    const t = setTimeout(() => {
      const start = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / duration);
        const v = a + (value - a) * (1 - Math.pow(1 - k, 4));
        from.current = v;
        setN(v);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [value, duration, delay]);
  const text = n.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span className={className} aria-hidden>
      {text}
    </span>
  );
}
