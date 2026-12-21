import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './motionPrefs';

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
  /** Skip hidden entrance on initial above-the-fold sections for instant route display */
  eager?: boolean;
}

/**
 * Lightweight IntersectionObserver hook with synchronous mount check, scroll fallback,
 * and reduced-motion safety so route transitions never leave sections stuck at opacity 0.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.08,
  rootMargin = '0px 0px -36px 0px',
  once = true,
  eager = false,
}: UseInViewOptions = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState<boolean>(() => {
    if (eager || typeof window === 'undefined') return true;
    return prefersReducedMotion() || typeof IntersectionObserver === 'undefined';
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || inView || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    if (rect.height >= 0 && rect.top <= window.innerHeight + 60) {
      setInView(true);
    }
  }, [inView]);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const revealIfVisible = () => {
      const latest = el.getBoundingClientRect();
      if (latest.top <= window.innerHeight + 80) {
        setInView(true);
        return true;
      }
      return false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 40) {
            setInView(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setInView(false);
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(el);

    const onScrollCheck = () => {
      if (revealIfVisible() && once) {
        observer.unobserve(el);
        window.removeEventListener('scroll', onScrollCheck);
      }
    };
    window.addEventListener('scroll', onScrollCheck, { passive: true });

    // Unconditional post-paint safety checks so delayed scroll-resets / layout shifts never trap opacity: 0
    const tFast = window.setTimeout(() => revealIfVisible(), 180);
    const tSafe = window.setTimeout(() => revealIfVisible(), 850);

    return () => {
      window.clearTimeout(tFast);
      window.clearTimeout(tSafe);
      window.removeEventListener('scroll', onScrollCheck);
      observer.disconnect();
    };
  }, [threshold, rootMargin, once, inView]);

  return { ref, inView };
}
