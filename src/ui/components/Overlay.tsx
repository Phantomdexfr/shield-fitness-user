import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Button, IconButton } from './Button';
import { LABELS } from './labels';
import { dur, keyboardInset, prefersReducedMotion, rubberBand, sheetDragStart, sheetRelease, sheetVelocity, type SheetDetent } from './motion';
import { cx } from './util';
import { useUx } from '../useUx';

/** Overlays open at once (a date sheet inside another sheet): the scroll lock stays until the last one closes. */
let openCount = 0;

/** Escape closes, page scroll locks, focus moves in and is restored on close. */
function useOverlay(open: boolean, onClose: () => void, ref: RefObject<HTMLElement>) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    openCount += 1;
    document.documentElement.classList.add('sf-scroll-lock');
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      openCount -= 1;
      if (openCount <= 0) {
        openCount = 0;
        document.documentElement.classList.remove('sf-scroll-lock');
      }
      previous?.focus?.();
    };
  }, [open]);
}

const DISMISS_DRAG_PX = 80;
/** A sheet opened by a tap (a 3D body, a map) gets the browser's follow-up click on its backdrop a moment later: ignore backdrop clicks for this long after opening. */
export const BACKDROP_GUARD_MS = 450;

/** Phase 153: things that use a dragging finger themselves. A sheet drag never starts on them. */
const NO_SHEET_DRAG = 'input,textarea,select,canvas,[contenteditable]:not([contenteditable="false"]),[role="slider"],[data-scroll-row],[data-nodrag],.sf-wheel,.sf-rt__grip';

/** Walks from the touched element up to the sheet body: is anything on the way a control or a sideways scroller, and how far is it scrolled down? */
function underFinger(target: Element, body: Element): { blocked: boolean; scrollTop: number } {
  let blocked = target.closest(NO_SHEET_DRAG) !== null;
  let scrollTop = 0;
  for (let el: Element | null = target; el; el = el === body ? null : el.parentElement) {
    scrollTop = Math.max(scrollTop, el.scrollTop || 0);
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) blocked = true;
  }
  return { blocked, scrollTop };
}

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  children?: ComponentChildren;
  /** Phase 134: pinned footer (Done / Save / Cancel). Always visible above the safe area; only `children` scrolls. Both styles. */
  footer?: ComponentChildren;
  /** Premium only: where the sheet rests when it opens. 'medium' (about half a screen) lets the person drag it up to large. Default 'large' (the classic height). */
  detent?: SheetDetent;
}

/** Bottom sheet. Premium (`ux.sheets`): finger-follow drag with velocity, detents, rubber-band, keyboard-aware. Classic: the old sheet, untouched. */
export function Sheet(props: SheetProps) {
  const ux = useUx('sheets');
  return ux === 'premium' ? <PremiumSheet {...props} /> : <ClassicSheet {...props} />;
}

/** Classic bottom sheet: drag the grip down to dismiss, tap the backdrop, press Escape or use the close button. */
function ClassicSheet({ open, onClose, title, closeLabel = LABELS.close, children, footer }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [dy, setDy] = useState(0);
  const start = useRef<number | null>(null);
  const openedAt = useRef(0);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) openedAt.current = performance.now();
  wasOpen.current = open;
  useOverlay(open, onClose, ref);
  if (!open) return null;

  const down = (e: PointerEvent) => {
    start.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (start.current !== null) setDy(Math.max(0, e.clientY - start.current));
  };
  const end = () => {
    if (start.current === null) return;
    start.current = null;
    if (dy > DISMISS_DRAG_PX) onClose();
    setDy(0);
  };

  return (
    <div class="sf-overlay sf-overlay--sheet" onClick={(e) => e.target === e.currentTarget && performance.now() - openedAt.current > BACKDROP_GUARD_MS && onClose()}>
      <div
        ref={ref}
        class={cx('sf-sheet', dy > 0 && 'sf-sheet--dragging')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={dy > 0 ? { transform: `translateY(${dy}px)` } : undefined}
      >
        <div
          class="sf-sheet__grip"
          aria-hidden="true"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <span class="sf-sheet__handle" />
        </div>
        <div class="sf-sheet__head">
          <h2 class="sf-sheet__title" id={titleId}>
            {title}
          </h2>
          <IconButton icon="x" label={closeLabel} onPress={onClose} />
        </div>
        <div class="sf-sheet__body">{children}</div>
        {footer && <div class="sf-sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Premium sheet (Phase 102): fading scrim, spring up, grab handle, the sheet follows the finger and lets go by distance or flick
 *  (Phase 153: by the handle, the header, or the content when it is at its top), medium and large stops, rubber-band when pulled past the top, lifted above the soft keyboard. Same markup and classes as classic. */
function PremiumSheet({ open, onClose, title, closeLabel = LABELS.close, children, footer, detent: initial = 'large' }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [dy, setDy] = useState(0);
  const [detent, setDetent] = useState<SheetDetent>(initial);
  const [leaving, setLeaving] = useState(false);
  const [kb, setKb] = useState(0);
  const drag = useRef<{ y0: number; raw: number; samples: Array<{ y: number; t: number }> } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ begin(y: number, t: number): void; follow(y: number, t: number): void; release(t: number): void; cancel(): void } | null>(null);
  const openedAt = useRef(0);
  const wasOpen = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  if (open && !wasOpen.current) openedAt.current = performance.now();
  wasOpen.current = open;
  const canMedium = initial === 'medium';
  useOverlay(open, onClose, ref);

  useEffect(() => {
    if (!open) return;
    setDetent(initial);
    setDy(0);
    setLeaving(false);
  }, [open, initial]);

  // Soft keyboard: the visual viewport shrinks, the layout viewport (iOS) does not.
  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const update = () => setKb(keyboardInset(window.innerHeight, vv));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      setKb(0);
    };
  }, [open]);

  // Phase 153: drag from the content. Touch events, not pointer events: the body scrolls natively, which cancels the pointer;
  // a non-passive touchmove lets the sheet take the finger before any scroll starts.
  useEffect(() => {
    const body = bodyRef.current;
    if (!open || !body) return;
    let touch: { id: number; x: number; y: number; under: { blocked: boolean; scrollTop: number }; dragging: boolean } | null = null;
    const find = (e: TouchEvent) => Array.from(e.changedTouches).find((t) => t.identifier === touch?.id);
    const stop = () => {
      if (touch?.dragging) gesture.current?.cancel();
      touch = null;
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length > 1) return stop(); // a second finger: give up
      const t = e.changedTouches[0];
      const target = e.target as Element;
      // A sheet opened inside this sheet looks after itself.
      if (!t || target.closest('.sf-sheet') !== ref.current) return;
      touch = { id: t.identifier, x: t.clientX, y: t.clientY, under: underFinger(target, body), dragging: false };
    };
    const onMove = (e: TouchEvent) => {
      const t = find(e);
      if (!touch || !t) return;
      const dx = t.clientX - touch.x;
      const dy = t.clientY - touch.y;
      if (!touch.dragging) {
        const what = sheetDragStart(dx, dy, touch.under);
        if (what === 'no') {
          touch = null;
          return;
        }
        if (what === 'wait') {
          // Hold back the browser's own pull / bounce while a downward drag is still possible.
          if (!touch.under.blocked && touch.under.scrollTop <= 0 && dy > 0 && dy >= Math.abs(dx) && e.cancelable) e.preventDefault();
          return;
        }
        if (!e.cancelable) {
          touch = null; // the browser is already scrolling
          return;
        }
        touch.dragging = true;
        gesture.current?.begin(touch.y, e.timeStamp);
      }
      if (e.cancelable) e.preventDefault();
      gesture.current?.follow(t.clientY, e.timeStamp);
    };
    const onEnd = (e: TouchEvent) => {
      if (!touch || !find(e)) return;
      if (touch.dragging) {
        if (e.cancelable) e.preventDefault(); // a drag is never also a tap
        gesture.current?.release(e.timeStamp);
      }
      touch = null;
    };
    body.addEventListener('touchstart', onStart, { passive: true });
    body.addEventListener('touchmove', onMove, { passive: false });
    body.addEventListener('touchend', onEnd, { passive: false });
    body.addEventListener('touchcancel', stop);
    return () => {
      body.removeEventListener('touchstart', onStart);
      body.removeEventListener('touchmove', onMove);
      body.removeEventListener('touchend', onEnd);
      body.removeEventListener('touchcancel', stop);
    };
  }, [open]);

  if (!open) return null;

  const dismiss = () => {
    const wait = dur('base');
    // The in-app Motion setting (data-motion) wins as well as the phone's: reduced = the sheet just goes.
    if (wait === 0 || prefersReducedMotion() || document.documentElement.getAttribute('data-motion') === 'reduced') {
      closeRef.current();
      return;
    }
    setLeaving(true);
    setDy(ref.current?.offsetHeight ?? 600);
    window.setTimeout(() => closeRef.current(), wait);
  };
  gesture.current = {
    begin(y, t) {
      if (leaving) return;
      drag.current = { y0: y, raw: 0, samples: [{ y, t }] };
    },
    follow(y, t) {
      const d = drag.current;
      if (!d) return;
      d.samples.push({ y, t });
      if (d.samples.length > 6) d.samples.shift();
      const raw = y - d.y0;
      d.raw = raw;
      // Pulled up past the top stop the sheet resists (rubber-band); pulled down it follows the finger one to one.
      setDy(raw >= 0 ? raw : -rubberBand(-raw));
    },
    release(t) {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      const what = sheetRelease(d.raw, sheetVelocity(d.samples, t), detent, canMedium);
      if (what === 'dismiss') {
        dismiss();
        return;
      }
      if (what === 'medium' || what === 'large') setDetent(what);
      setDy(0);
    },
    cancel() {
      if (!drag.current) return;
      drag.current = null;
      setDy(0);
    },
  };
  // The handle and the header: plain pointer drag (mouse and finger). The close button stays a button.
  const handle = {
    onPointerDown: (e: PointerEvent) => {
      if ((e.target as Element).closest('button')) return;
      gesture.current?.begin(e.clientY, e.timeStamp);
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => gesture.current?.follow(e.clientY, e.timeStamp),
    onPointerUp: (e: PointerEvent) => gesture.current?.release(e.timeStamp),
    onPointerCancel: () => gesture.current?.cancel(),
  };

  const dragging = drag.current !== null;
  const progress = Math.min(1, Math.max(0, dy) / Math.max(1, ref.current?.offsetHeight ?? 600));
  return (
    <div
      class={cx('sf-overlay sf-overlay--sheet', leaving && 'sf-overlay--leaving')}
      style={{ '--sheet-kb': `${kb}px`, '--scrim-o': String(1 - progress * 0.9) } as never}
      onClick={(e) => e.target === e.currentTarget && performance.now() - openedAt.current > BACKDROP_GUARD_MS && dismiss()}
    >
      <div
        ref={ref}
        class={cx('sf-sheet', 'sf-sheet--premium', `sf-sheet--${detent}`, dragging && 'sf-sheet--dragging')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-detent={detent}
        style={dy !== 0 ? { transform: `translateY(${dy}px)` } : undefined}
      >
        <div class="sf-sheet__grip" aria-hidden="true" {...handle}>
          <span class="sf-sheet__handle" />
        </div>
        <div class="sf-sheet__head" {...handle}>
          <h2 class="sf-sheet__title" id={titleId}>
            {title}
          </h2>
          <IconButton icon="x" label={closeLabel} onPress={dismiss} />
        </div>
        <div ref={bodyRef} class="sf-sheet__body">{children}</div>
        {footer && <div class="sf-sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

export interface DialogProps {
  open: boolean;
  title: string;
  message?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive confirm (brick, never pink). */
  danger?: boolean;
  children?: ComponentChildren;
}

/** Centred confirm dialog: one clear primary action, one way out. */
export function Dialog({ open, title, message, onConfirm, onCancel, confirmLabel = LABELS.confirm, cancelLabel = LABELS.cancel, danger, children }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const msgId = useId();
  useOverlay(open, onCancel, ref);
  if (!open) return null;
  return (
    <div class="sf-overlay sf-overlay--dialog" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        ref={ref}
        class="sf-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? msgId : undefined}
        tabIndex={-1}
      >
        <h2 class="sf-dialog__title" id={titleId}>
          {title}
        </h2>
        {message && (
          <p class="sf-dialog__message" id={msgId}>
            {message}
          </p>
        )}
        {children}
        <div class="sf-dialog__actions">
          <Button variant="secondary" onPress={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onPress={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
