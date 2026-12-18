import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './motionPrefs';

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}

/**
 * Lightweight IntersectionObserver hook with reduced-motion and already-visible safety checks
 * so elements are never permanently trapped invisible.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.08,
  rootMargin = '0px 0px -36px 0px',
  once = true,
}: UseInViewOptions = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return prefersReducedMotion() || typeof IntersectionObserver === 'undefined';
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    // Reveal immediately if already inside or scrolled past the viewport
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      setInView(true);
      if (once) return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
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

    // Safety net: ensure element never stays hidden if browser tab was backgrounded or resized
    const safetyTimer = window.setTimeout(() => {
      const latest = el.getBoundingClientRect();
      if (latest.top <= window.innerHeight) {
        setInView(true);
      }
    }, 1400);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [threshold, rootMargin, once]);

  return { ref, inView };
}
