import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const timer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('grace:scroll-trigger-refresh'));
    }, 80);
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
