// Phase 103 (ux.motion): the DOM side of page motion. The rules live in src/ui/components/motion.ts (pure, tested);
// this file reads the history counter, runs the back swipe and the shared-element View Transition. Classic never calls it.
import { dragShare } from '../shared/tabMotion';
import { useEffect } from 'preact/hooks';
import { SWIPE_EDGE_PX, SWIPE_MIN_PX, createSwipe, motionAllowed, navDirection, swipeBackStarts, type PageDir, type SwipeTracker } from '../ui/components/motion';
import { tick as buzz } from '../ui/components/haptics';
import { currentUx } from '../ui/useUx';
import { navIndex } from './navBack';

const rootMotion = (): string | null => document.documentElement.getAttribute('data-motion');
/** Premium page motion is on and allowed right now. */
export const pageMotionOn = (): boolean => currentUx('motion') === 'premium' && motionAllowed(rootMotion());

let swipeJustWent = false;
let vtJustRan = false;

/** What the page that has just mounted should do. Reads (and clears) the one-shot flags set by the swipe and by a View Transition. */
export function consumePageDir(prevIdx: number, nextIdx: number): PageDir {
  if (swipeJustWent) {
    swipeJustWent = false;
    return 'swipe';
  }
  if (vtJustRan) {
    vtJustRan = false;
    return 'vt';
  }
  return navDirection(prevIdx, nextIdx);
}

type Vt = { finished: Promise<unknown> };
type VtDoc = Document & { startViewTransition?: (cb: () => Promise<void> | void) => Vt };
export const viewTransitionsSupported = (): boolean => typeof (document as VtDoc).startViewTransition === 'function';

/** Not requestAnimationFrame: the page does not paint while a View Transition waits for its DOM update, so frames never come and the transition times out. */
const tick = () => new Promise<void>((r) => setTimeout(r, 16));
export const SHARED_NAME = 'sf-ex-title';

/** Open an exercise from a library row: the row's name grows into the page's big title. Returns false (do nothing, let the normal link run)
 *  when the browser has no View Transitions, motion is off, or this is a modified click. Where it returns true the navigation is done. */
export function sharedNavigate(row: HTMLElement | null, go: () => void): boolean {
  if (!row || !pageMotionOn() || !viewTransitionsSupported()) return false;
  const name = row.querySelector<HTMLElement>('.sf-lib__name');
  if (!name) return false;
  name.style.viewTransitionName = SHARED_NAME;
  vtJustRan = true;
  let tagged: HTMLElement | null = null;
  const vt = (document as VtDoc).startViewTransition!(async () => {
    go();
    // Wait (at most ~0.6 s) for the new page's big title; a slow chunk just means no shared element.
    for (let i = 0; i < 36; i += 1) {
      await tick();
      const h1 = document.querySelector<HTMLElement>('.sf-page h1');
      if (h1 && h1 !== name) {
        name.style.viewTransitionName = '';
        h1.style.viewTransitionName = SHARED_NAME;
        tagged = h1;
        return;
      }
    }
  });
  const clear = () => {
    name.style.viewTransitionName = '';
    if (tagged) tagged.style.viewTransitionName = '';
    vtJustRan = false;
  };
  void vt.finished.then(clear, clear);
  return true;
}

/** Swipe from the left edge to go back: the page follows the finger, a short pull springs back, a long pull or a flick goes back
 *  with one real `history.back()` (the browser's history stays the truth). Touch only. */
export function useSwipeBack(): void {
  useEffect(() => {
    // Phase 126: the shared swipe (motion.ts) decides and draws; this only owns the edge start and the one history.back().
    let g: { id: number; tr: SwipeTracker; el: HTMLElement; live: boolean } | null = null;
    const page = () => document.querySelector<HTMLElement>('.sf-page');
    const reset = (el: HTMLElement, animate: boolean) => {
      el.style.transition = animate ? 'transform var(--dur-base) var(--ease-spring)' : '';
      el.style.transform = '';
      if (animate) window.setTimeout(() => { el.style.transition = ''; }, 260);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      if (!pageMotionOn() || document.documentElement.classList.contains('sf-scroll-lock')) return;
      if (!swipeBackStarts(e.clientX, navIndex() > 0)) return;
      const el = page();
      if (!el) return;
      const w = window.innerWidth;
      const tr = createSwipe({ commitPx: Math.max(SWIPE_MIN_PX, w * 0.4), leftMax: 0, rightMax: w, can: { left: false, right: true } });
      tr.start(e.clientX, e.clientY, e.timeStamp);
      g = { id: e.pointerId, tr, el, live: false };
    };
    const move = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const f = g.tr.move(e.clientX, e.clientY, e.timeStamp);
      if (f.axis === 'y') { g = null; return; } // a scroll, not a swipe
      if (f.axis !== 'x') return;
      g.live = true;
      if (f.crossed) buzz();
      g.el.style.transition = 'none';
      g.el.style.transform = `translateX(${Math.max(0, f.offset)}px)`;
    };
    const up = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const s = g;
      g = null;
      if (!s.live) return;
      const r = s.tr.end(e.clientX, e.clientY, e.timeStamp);
      if (r.result === 'right' && r.dx >= SWIPE_MIN_PX) {
        swipeJustWent = true;
        history.back();
      } else reset(s.el, true);
    };
    const cancel = () => {
      if (g?.live) { reset(g.el, true); setTabDrag(null); }
      g = null;
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
    };
  }, []);
}

// Phase 127: swipe between the five tabs (Today, Body, Train, Library, Me). Premium only; every tab still has its tab-bar button.
/** Things a tab swipe must never start on: the body figure, chip and thumbnail rows, set rows, wheels, charts, sheets, the 3D canvas, sliders, inputs, anything marked `data-no-tab-swipe`. */
export const TAB_SWIPE_BLOCK =
  '.sf-body,.sf-body__svg,.sf-chips,.sf-chip,.sf-lib__mrow,.sf-lib__chips,.sf-rt__chips,.sf-atlas__chips,.sf-anat__chips,.sf-lg__row,.sf-wheel,.sf-ch,.sf-ch-plot,.sf-overlay,.sf-sheet,.sf-atlas__stage,.sf-anat__stage,.sf-anat__host,.sf-cue__track,.sf-rcp__track,.sf-seg,canvas,input,textarea,select,[contenteditable],[role="slider"],[role="dialog"],[data-no-tab-swipe]';
/** Is this a place where a tab swipe must not start? Also true inside any element that scrolls sideways by itself. */
export function tabSwipeBlocked(el: Element | null): boolean {
  if (!el || typeof el.closest !== 'function') return true;
  if (el.closest(TAB_SWIPE_BLOCK)) return true;
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
}
/** Index of the neighbouring tab for a swipe, or -1 at either end (the page then only rubber-bands). `side` is the committed swipe side: left goes to the next tab. */
export function neighbourTab(index: number, side: 'left' | 'right', count: number): number {
  const n = side === 'left' ? index + 1 : index - 1;
  return index < 0 || n < 0 || n >= count ? -1 : n;
}
/** A swipe may start only away from the screen edges (system gestures, and the back swipe's own strip). */
export function tabSwipeStartX(x: number, width: number): boolean {
  return x > SWIPE_EDGE_PX * 1.5 && x < width - SWIPE_EDGE_PX * 1.5;
}

/** Phase 140-b: while a tab swipe is live the tab bar's marker follows the finger (`--tab-drag`, in tabs). Off does not follow. `null` hands control back. */
export function setTabDrag(share: number | null): void {
  const root = document.documentElement;
  if (share === null || root.dataset.tabLook === 'off') {
    root.style.removeProperty('--tab-drag');
    delete root.dataset.tabDrag;
    return;
  }
  root.style.setProperty('--tab-drag', String(share));
  root.dataset.tabDrag = '';
}

/** Swipe left or right on a top-level tab page to go to the next or previous tab: the page follows the finger, rubber-bands at the first and last tab,
 *  and a far or fast release navigates with `go(path)`. Touch only; a sub-page, an open sheet, or any excluded target never starts one. */
export function useTabSwipe(tabIndex: number, paths: readonly string[], go: (path: string) => void): void {
  useEffect(() => {
    if (tabIndex < 0) return;
    let g: { id: number; tr: SwipeTracker; el: HTMLElement; live: boolean; x0: number; y0: number } | null = null;
    const reset = (el: HTMLElement, animate: boolean) => {
      el.style.transition = animate ? 'transform var(--dur-base) var(--ease-spring)' : '';
      el.style.transform = '';
      if (animate) window.setTimeout(() => { el.style.transition = ''; }, 260);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      if (!pageMotionOn() || document.documentElement.classList.contains('sf-scroll-lock')) return;
      if (!tabSwipeStartX(e.clientX, window.innerWidth)) return;
      if (tabSwipeBlocked(e.target as Element | null)) return;
      const el = document.querySelector<HTMLElement>('.sf-page');
      if (!el) return;
      const w = window.innerWidth;
      const can = { left: neighbourTab(tabIndex, 'left', paths.length) >= 0, right: neighbourTab(tabIndex, 'right', paths.length) >= 0 };
      const tr = createSwipe({ commitPx: Math.max(SWIPE_MIN_PX, w * 0.3), leftMax: w, rightMax: w, can });
      tr.start(e.clientX, e.clientY, e.timeStamp);
      g = { id: e.pointerId, tr, el, live: false, x0: e.clientX, y0: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const f = g.tr.move(e.clientX, e.clientY, e.timeStamp);
      if (f.axis === 'y') { g = null; return; } // a scroll, never a swipe
      if (f.axis !== 'x') return;
      g.live = true;
      if (f.crossed) buzz();
      g.el.style.transition = 'none';
      g.el.style.transform = `translateX(${f.offset}px)`;
      setTabDrag(dragShare(f.offset, window.innerWidth));
    };
    const up = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const s = g;
      g = null;
      if (!s.live) return;
      const r = s.tr.end(e.clientX, e.clientY, e.timeStamp);
      if (r.result === 'cancel') { reset(s.el, true); setTabDrag(null); return; }
      const to = neighbourTab(tabIndex, r.result, paths.length);
      if (to < 0) { reset(s.el, true); setTabDrag(null); return; }
      reset(s.el, false);
      go(paths[to]!);
    };
    // The browser would otherwise start its own pan and cancel the pointer. Block that only while a tab swipe is being tracked and is clearly sideways
    // (a swipe never starts on a scroller or an excluded target, so no native sideways scroll is lost); vertical scrolling is never blocked.
    const touchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!g || !t || !e.cancelable) return;
      const dx = Math.abs(t.clientX - g.x0);
      const dy = Math.abs(t.clientY - g.y0);
      if (dx > dy && dx > 2) e.preventDefault();
    };
    const cancel = () => {
      if (g?.live) { reset(g.el, true); setTabDrag(null); }
      g = null;
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      document.removeEventListener('touchmove', touchMove);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
    };
  }, [tabIndex, paths, go]);
}

export { SWIPE_EDGE_PX };
