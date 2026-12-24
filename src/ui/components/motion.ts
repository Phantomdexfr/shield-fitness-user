// Motion helpers. Durations mirror --dur-* in tokens.css; reduced motion zeroes everything.
export const DUR = { fast: 90, base: 180, slow: 320 } as const;
export const MAX_STAGGERED_ITEMS = 8;
const STAGGER_STEP_MS = 40;

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Duration in ms for JS-driven timing; 0 under reduced motion. */
export function dur(name: keyof typeof DUR): number {
  return prefersReducedMotion() ? 0 : DUR[name];
}

/** List entry delay: short stagger, only the first 8 items animate, none under reduced motion. */
export function staggerDelay(index: number): number {
  if (prefersReducedMotion() || index >= MAX_STAGGERED_ITEMS) return 0;
  return index * STAGGER_STEP_MS;
}

// Phase 102: pure sheet maths (premium sheets). No DOM here; Overlay.tsx feeds it numbers from pointer events.
export type SheetDetent = 'medium' | 'large';
export type SheetRelease = 'dismiss' | 'medium' | 'large' | 'stay';
export const SHEET = {
  /** Pull down this far (px) and let go: the sheet goes (the classic sheet uses the same 80). */
  dismissPx: 80,
  /** A flick faster than this (px per ms) counts as a decision even if it was short. */
  flingPxMs: 0.6,
  /** Phase 153: a finger must travel this far (px) on the content before it counts as a drag; less stays a tap. */
  startPx: 8,
  /** Height caps in dvh: medium is about half a screen, large is the classic cap. */
  mediumDvh: 55,
  largeDvh: 90,
} as const;

/** Resistance when a sheet is pulled past its limit: grows with the pull but never passes `dim`. 0 stays 0. */
export function rubberBand(over: number, dim = 320): number {
  if (!(over > 0) || !(dim > 0)) return 0;
  return (1 - 1 / ((over * 0.55) / dim + 1)) * dim;
}

/** Speed in px/ms (positive = moving down) from the two newest pointer samples; 0 when they are too close in time or too old.
 *  `liftAt` (when the finger lifted): a finger that paused before lifting is not a flick, so a newest sample older than 100 ms means 0. */
export function sheetVelocity(samples: ReadonlyArray<{ y: number; t: number }>, liftAt?: number): number {
  const a = samples[samples.length - 2];
  const b = samples[samples.length - 1];
  if (!a || !b || b.t - a.t < 1 || b.t - a.t > 120) return 0;
  if (liftAt !== undefined && liftAt - b.t > 100) return 0;
  return (b.y - a.y) / (b.t - a.t);
}

/** What a sheet does when the finger lifts. `dy` px dragged (positive = down), `velocity` px/ms (positive = down). */
export function sheetRelease(dy: number, velocity: number, detent: SheetDetent, canMedium: boolean): SheetRelease {
  const down = dy >= SHEET.dismissPx || velocity >= SHEET.flingPxMs;
  const up = -dy >= SHEET.dismissPx || velocity <= -SHEET.flingPxMs;
  if (down && !(up && dy < 0)) {
    // From large, with a medium stop: one step down, unless it was a long pull or a hard flick.
    const far = dy >= SHEET.dismissPx * 2.5 || velocity >= SHEET.flingPxMs * 2;
    if (detent === 'large' && canMedium && !far) return 'medium';
    return 'dismiss';
  }
  if (up) return detent === 'medium' && canMedium ? 'large' : 'stay';
  return 'stay';
}

/** Phase 153: may a finger moving on the sheet's CONTENT start dragging the sheet? Only downward, mostly vertical, with the content
 *  at its top and not on a control that uses the finger itself (`blocked`). 'no' is final for the gesture: scrolling never turns into a drag. */
export function sheetDragStart(dx: number, dy: number, o: { blocked: boolean; scrollTop: number }): 'drag' | 'wait' | 'no' {
  if (o.blocked || o.scrollTop > 0) return 'no';
  if (Math.abs(dx) < SHEET.startPx && Math.abs(dy) < SHEET.startPx) return 'wait';
  return dy > 0 && dy > Math.abs(dx) ? 'drag' : 'no';
}

/** Pixels the on-screen keyboard covers at the bottom (0 without a visual viewport or with no keyboard). */
export function keyboardInset(layoutH: number, vv: { height: number; offsetTop: number } | null | undefined): number {
  if (!vv) return 0;
  const covered = layoutH - vv.height - vv.offsetTop;
  return covered > 40 ? Math.round(covered) : 0;
}

// Phase 103: pure navigation rules (premium page motion). No DOM here; src/app/pageMotion.ts feeds numbers in.
export type NavDirection = 'push' | 'pop' | 'none';
/** What a page change looks like: `push` slides in from the right, `pop` from the left, `swipe` (the finger already moved the page) and `vt` (a View Transition draws it) draw nothing extra. */
export type PageDir = NavDirection | 'swipe' | 'vt';
/** The back swipe starts only this close to the left edge (px). */
export const SWIPE_EDGE_PX = 20;
/** A pull shorter than this (px) is never a back swipe, whatever its speed. */
export const SWIPE_MIN_PX = 40;

/** Direction from the in-app history counter (`navIndex()`): deeper = push, shallower = pop, same (tab switch, replace) = none.
 *  The browser's own history stays the source of truth: this only reads the counter, it never decides where to go. */
export function navDirection(prevIdx: number, nextIdx: number): NavDirection {
  if (nextIdx > prevIdx) return 'push';
  if (nextIdx < prevIdx) return 'pop';
  return 'none';
}

/** Back swipe release: far enough (40% of the width) or a quick flick (px/ms, positive = right) goes back; a short pull cancels. */
export function swipeBackRelease(dx: number, velocity: number, width: number): 'back' | 'cancel' {
  if (!(width > 0) || dx < SWIPE_MIN_PX) return 'cancel';
  return dx >= width * 0.4 || velocity >= 0.5 ? 'back' : 'cancel';
}

/** Is a gesture starting at (x, y) a back swipe candidate? Needs an in-app page behind, a start at the left edge. */
export function swipeBackStarts(x: number, hasHistory: boolean): boolean {
  return hasHistory && x >= 0 && x <= SWIPE_EDGE_PX;
}

/** Full motion: the phone's setting AND the in-app Motion setting both allow it (either one says reduced = no motion). */
export function motionAllowed(rootMotion: string | null | undefined): boolean {
  return !prefersReducedMotion() && rootMotion !== 'reduced';
}

// Phase 104: pure feedback rules (premium motion II). No DOM here; Feedback.tsx and the charts feed values in.
/** Does a feedback animation (count-up, draw-in, set check, PR mark, pull) play? Classic keeps its old rule (the phone's setting only);
 *  Premium also obeys the in-app Motion setting (`data-motion="reduced"` = nothing plays). */
export function fxPlays(style: 'premium' | 'classic', rootMotion: string | null | undefined): boolean {
  return style === 'premium' ? motionAllowed(rootMotion) : !prefersReducedMotion();
}

const played = new Set<string>();
let playedView = '';
/** "Once per view": true the first time a (view, key) pair asks, false after that, until the view (the page path) changes.
 *  A page that re-reads its data (or remounts a tile) therefore never replays a count-up or a draw-in. */
export function claimPlay(view: string, key: string): boolean {
  if (view !== playedView) {
    played.clear();
    playedView = view;
  }
  if (played.has(key)) return false;
  played.add(key);
  return true;
}
/** Test helper: forget what has played. */
export function resetPlayed(): void {
  played.clear();
  playedView = '';
}

/** Pull to refresh: pull this far (px, after resistance) and let go to refresh; the pull never shows more than `maxPx`. */
export const PULL = { thresholdPx: 64, maxPx: 110, resist: 0.5, startSlackPx: 8 } as const;
export type PullState = 'idle' | 'pulling' | 'ready';

/** How far the page is shown pulled for a finger moved `dy` px down: half the finger distance, capped. Up or zero stays 0. */
export function pullDistance(dy: number): number {
  if (!(dy > 0)) return 0;
  return Math.min(PULL.maxPx, dy * PULL.resist);
}
/** Where the pull is: nothing, still short of the threshold, or far enough to refresh on release. */
export function pullState(shown: number): PullState {
  if (!(shown > 0)) return 'idle';
  return shown >= PULL.thresholdPx ? 'ready' : 'pulling';
}
/** What lifting the finger does. */
export function pullRelease(shown: number): 'refresh' | 'cancel' {
  return pullState(shown) === 'ready' ? 'refresh' : 'cancel';
}
/** A pull may start only with the page at the very top, a finger (touch), nothing else busy, and not while a refresh runs. */
export function pullMayStart(scrollY: number, busy: boolean): boolean {
  return !busy && scrollY <= 0;
}
/** The first move decides: downward and mostly vertical = a pull; anything else hands the gesture back to the page. */
export function pullIsVertical(dx: number, dy: number): boolean {
  return dy > PULL.startSlackPx && dy > Math.abs(dx);
}

/** A skeleton shows only after this long (ms): a load faster than that never flashes grey blocks. CSS uses the same number as a delay. */
export const SKELETON_DELAY_MS = 150;

// Phase 126: ONE shared swipe behaviour (docs/MILESTONE_13_PLAN.md 4.8). Pure: the DOM side feeds in pointer numbers and time.
// It follows the finger, rubber-bands past its limits, decides by distance or by a flick, and a vertical drag never becomes a swipe.
export const SWIPE = {
  /** Under this much sideways travel nothing follows yet. */
  slackPx: 8,
  /** Sideways must beat vertical by this factor to count as a swipe. */
  ratio: 1.5,
  /** Vertical travel past this, with vertical winning, hands the gesture to the scroll for good. */
  scrollLockPx: 10,
  /** A flick (px/ms) must also have travelled at least this far. */
  flickMinPx: 24,
  flickPxMs: 0.5,
  /** How far past its limit the page may be pulled (rubber band ceiling, px). */
  bandPx: 40,
} as const;
export type SwipeSide = 'left' | 'right';
export type SwipeAxis = 'none' | 'x' | 'y';

/** Which way is this drag going? `y` is final (a scroll); `none` is still undecided. Sideways needs the slack AND to beat vertical by the ratio. */
export function swipeAxis(dx: number, dy: number): SwipeAxis {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ay > SWIPE.scrollLockPx && ay >= ax) return 'y';
  if (ax >= SWIPE.slackPx && ax >= ay * SWIPE.ratio) return 'x';
  return 'none';
}

/** Where the moving thing is drawn for a finger moved `dx`: 1:1 up to its limit on that side, then a rubber band (never past limit + `bandPx`).
 *  A side with limit 0 only gives a small rubber nudge, so the page still feels like it hit a wall. */
export function swipeOffset(dx: number, leftMax: number, rightMax: number): number {
  if (!Number.isFinite(dx) || dx === 0) return 0;
  const lim = dx > 0 ? rightMax : leftMax;
  const a = Math.abs(dx);
  const shown = a <= lim ? a : lim + rubberBand(a - lim, SWIPE.bandPx);
  return dx > 0 ? shown : -shown;
}

/** Speed in px/ms sideways (positive = right) from the two newest samples; 0 when they are too close or too far apart in time, or the finger paused before lifting. */
export function swipeVelocity(samples: ReadonlyArray<{ x: number; t: number }>, liftAt?: number): number {
  const a = samples[samples.length - 2];
  const b = samples[samples.length - 1];
  if (!a || !b || b.t - a.t < 4 || b.t - a.t > 120) return 0;
  if (liftAt !== undefined && liftAt - b.t > 100) return 0;
  return (b.x - a.x) / (b.t - a.t);
}

/** What lifting the finger does. Far enough (`commitPx`), or a quick flick of at least `flickMinPx`, commits that side; anything else springs back.
 *  `can` says which sides have an action at all (a side with none always springs back). */
export function swipeRelease(dx: number, dy: number, velocity: number, commitPx: number, can: { left: boolean; right: boolean } = { left: true, right: true }): SwipeSide | 'cancel' {
  if (swipeAxis(dx, dy) !== 'x') return 'cancel';
  const side: SwipeSide = dx < 0 ? 'left' : 'right';
  if (!can[side]) return 'cancel';
  const far = Math.abs(dx) >= commitPx;
  const flick = Math.abs(dx) >= SWIPE.flickMinPx && (dx < 0 ? velocity <= -SWIPE.flickPxMs : velocity >= SWIPE.flickPxMs);
  return far || flick ? side : 'cancel';
}

export interface SwipeOpts {
  commitPx: number;
  /** Most the thing follows the finger to the left / right before the rubber band (px). */
  leftMax: number;
  rightMax: number;
  can?: { left: boolean; right: boolean };
}
export interface SwipeFrame {
  axis: SwipeAxis;
  /** Draw the thing this far from rest (px). 0 until the swipe is decided, and always 0 for a scroll. */
  offset: number;
  /** Would letting go now commit this side? (Drives the label behind and the one haptic tick.) */
  ready: SwipeSide | null;
  /** True the moment `ready` first becomes set in this gesture (fire the haptic once). */
  crossed: boolean;
}
export interface SwipeTracker {
  start(x: number, y: number, t: number): void;
  move(x: number, y: number, t: number): SwipeFrame;
  /** The finger lifted at (x, y, t). Works with no `move` before it (a quick synthetic or mouse drag). */
  end(x: number, y: number, t: number): { result: SwipeSide | 'cancel'; dx: number };
  cancel(): void;
  active(): boolean;
}

/** The one gesture state machine every swipe uses. `follow` false (reduced motion, Classic) means nothing is drawn (offset 0, no label) but a release still decides the same way. */
export function createSwipe(opts: SwipeOpts, follow: () => boolean = () => true): SwipeTracker {
  const can = opts.can ?? { left: true, right: true };
  let s: { x0: number; y0: number; axis: SwipeAxis; samples: Array<{ x: number; t: number }>; ready: SwipeSide | null } | null = null;
  const none: SwipeFrame = { axis: 'none', offset: 0, ready: null, crossed: false };
  return {
    start(x, y, t) {
      s = { x0: x, y0: y, axis: 'none', samples: [{ x, t }], ready: null };
    },
    move(x, y, t) {
      if (!s) return none;
      const dx = x - s.x0;
      const dy = y - s.y0;
      if (s.axis === 'y') return { axis: 'y', offset: 0, ready: null, crossed: false };
      if (s.axis === 'none') s.axis = swipeAxis(dx, dy);
      if (s.axis !== 'x') return { axis: s.axis, offset: 0, ready: null, crossed: false };
      const last = s.samples[s.samples.length - 1];
      if (!last || t - last.t >= 4) s.samples.push({ x, t });
      if (s.samples.length > 4) s.samples.shift();
      const side: SwipeSide = dx < 0 ? 'left' : 'right';
      const ready = can[side] && Math.abs(dx) >= opts.commitPx ? side : null;
      const crossed = ready !== null && s.ready === null;
      s.ready = ready;
      if (!follow()) return { axis: 'x', offset: 0, ready: null, crossed };
      return { axis: 'x', offset: swipeOffset(dx, can.left ? opts.leftMax : 0, can.right ? opts.rightMax : 0), ready, crossed };
    },
    end(x, y, t) {
      const st = s;
      s = null;
      if (!st) return { result: 'cancel', dx: 0 };
      const dx = x - st.x0;
      const dy = y - st.y0;
      if (st.axis === 'y') return { result: 'cancel', dx };
      return { result: swipeRelease(dx, dy, swipeVelocity(st.samples, t), opts.commitPx, can), dx };
    },
    cancel() {
      s = null;
    },
    active: () => s !== null && s.axis === 'x',
  };
}
