import gsap from 'gsap';
import { ScrollTrigger, SplitText } from 'gsap/all';
export { prefersReducedMotion } from './motionPrefs';

let registered = false;

export function ensureGsapPlugins() {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
    registered = true;
  }
}
