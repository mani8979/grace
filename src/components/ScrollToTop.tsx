import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (pathname !== '/') return;
    const raf = window.requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent('grace:scroll-trigger-refresh'));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pathname]);

  return null;
}
