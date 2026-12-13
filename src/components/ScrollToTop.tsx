import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/all';
import { ensureGsapPlugins } from '../utils/gsapSetup';

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    ensureGsapPlugins();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 80);
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
