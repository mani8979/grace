import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
export { prefersReducedMotion } from './motionPrefs';

let registered = false;

export function ensureGsapPlugins() {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    registered = true;
  }
}
