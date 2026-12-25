// Phase 149: the opening-animation player. Started from src/main.tsx only when the app is installed; fills the empty #splash overlay of
// index.html with the next animation (1..N, then 1), and removes the overlay when the animation has ended AND the app has rendered.
// The app loads behind it. A tap skips. A 6 s hard timeout, or any error, removes the overlay: the app can never be stuck behind it.
import './splash.css';
import { t } from '../../i18n';
import { nextSplash, SPLASH_STORE_KEY } from '../../shared/splash';
import { LAYERS, SPLASH_ANIMS } from './anims';

const HARD_MS = 6000;
const FADE_MS = 450;
const STILL_MS = 900;

function div(cls: string, tag = 'div'): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
}

function layer(base: string, name: string): HTMLImageElement {
  const i = document.createElement('img');
  i.className = `sp-l sp-l-${name}`;
  i.src = `${base}icons/splash/${name}.png`;
  i.alt = '';
  return i;
}

/** Which animation is next: read the last number, store the new one (try/catch: private mode can refuse storage). */
function advance(): number {
  let last: string | null = null;
  try {
    last = window.localStorage.getItem(SPLASH_STORE_KEY);
  } catch {
    /* no storage: always animation 1 */
  }
  const n = nextSplash(last, SPLASH_ANIMS.length);
  try {
    window.localStorage.setItem(SPLASH_STORE_KEY, String(n));
  } catch {
    /* ignore */
  }
  return n;
}

export function startSplash(): void {
  const host = document.getElementById('splash');
  if (!host) return;
  const root = document.documentElement;
  if (root.getAttribute('data-ux-surfaces') === 'classic') {
    host.remove(); // Classic gets no animation
    return;
  }
  let finished = false;
  let cleanup: (() => void) | null = null;
  let observer: MutationObserver | null = null;
  const timers: number[] = [];
  const stop = () => {
    for (const id of timers.splice(0)) window.clearTimeout(id);
    observer?.disconnect();
    try {
      cleanup?.();
    } catch {
      /* ignore */
    }
    cleanup = null;
  };
  const remove = () => {
    stop();
    host.remove();
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    stop();
    try {
      host.classList.add('sp-out');
      timers.push(window.setTimeout(remove, FADE_MS));
    } catch {
      remove();
    }
  };
  // Hard timeout first, so nothing below can leave the overlay up.
  timers.push(
    window.setTimeout(() => {
      finished = true;
      remove();
    }, HARD_MS),
  );
  try {
    const base = import.meta.env.BASE_URL;
    // Phase 176: battery, power mode and the phone's reduced-motion setting never stop it; only the app's own two Motion choices do.
    const still = root.getAttribute('data-motion') === 'reduced' || root.getAttribute('data-ux-motion') === 'classic';
    const anim = still ? null : SPLASH_ANIMS[advance() - 1];
    host.setAttribute('data-n', anim ? String(anim.n) : 'still');
    host.style.setProperty('--sp-full', `url("${base}icons/splash/full.png")`);

    const stage = div('sp-stage');
    const logo = div('sp-logo');
    for (const name of anim ? (anim.layers ?? LAYERS) : (['full'] as const)) logo.append(layer(base, name));
    if (anim?.inner) logo.append(...anim.inner());
    const title = div('', 'h1');
    title.textContent = t('splash.title');
    const tagline = div('', 'p');
    tagline.textContent = t('splash.tagline');
    if (anim?.outer) stage.append(...anim.outer());
    stage.append(logo, title, tagline);
    host.append(stage);

    const appReady = () => (document.getElementById('app')?.childElementCount ?? 0) > 0;
    let timeUp = false;
    const check = () => {
      if (timeUp && appReady()) finish();
    };
    const app = document.getElementById('app');
    if (app) {
      observer = new MutationObserver(check);
      observer.observe(app, { childList: true });
    }
    timers.push(
      window.setTimeout(() => {
        timeUp = true;
        check();
      }, anim ? anim.ms : STILL_MS),
    );
    host.style.pointerEvents = 'auto'; // a tap skips
    host.addEventListener('pointerdown', finish, { once: true });
    if (anim?.run) cleanup = anim.run({ logo, fullUrl: `${base}icons/splash/full.png`, stage });
  } catch {
    remove();
  }
}
