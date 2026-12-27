// When to publish (Phase 200): 2 seconds after a change, on open, on return to the foreground and when the network is
// back; after a failure, again with a growing pause. A closed app sends nothing.

import { addChangeListener } from '../local';
import { spectateAvailable } from './spectateClient';
import { specEnv } from './spectateFlow';
import { publishOnce, type PublishResult } from './spectatePublish';

export const DEBOUNCE_MS = 2000;
export const RETRY_MS = 30_000;
export const MAX_RETRY_MS = 5 * 60_000;
/** How often an open invite is asked about. With the invite sheet's own asking this stays under 60 per 10 minutes. */
export const ASK_MS = 45_000;

export interface PublishDeps {
  run: (ask: boolean) => Promise<PublishResult>;
  now: () => number;
  isHidden: () => boolean;
}

export function createPublisher({ run, now, isHidden }: PublishDeps) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let due = 0;
  let running = false;
  let dirty = false;
  let fails = 0;
  let holdUntil = 0;
  let askedAt = -ASK_MS;

  /** The earliest request wins, so a stream of changes cannot push the upload back for ever. */
  const schedule = (delay: number): void => {
    const at = Math.max(now() + delay, holdUntil);
    if (timer !== undefined && due <= at) return;
    clearTimeout(timer);
    due = at;
    timer = setTimeout(() => void fire(), at - now());
  };

  const fire = async (): Promise<void> => {
    timer = undefined;
    if (running) {
      dirty = true;
      return;
    }
    running = true;
    const ask = now() - askedAt >= ASK_MS;
    if (ask) askedAt = now();
    try {
      const r = await run(ask);
      fails = 0;
      if (r.again || dirty) schedule(DEBOUNCE_MS);
      else if (r.invited && !isHidden()) schedule(ASK_MS);
    } catch {
      holdUntil = now() + Math.min(MAX_RETRY_MS, RETRY_MS * 2 ** fails++);
      schedule(0);
    } finally {
      running = false;
      dirty = false;
    }
  };

  return {
    /** Something changed. */
    changed: (): void => schedule(DEBOUNCE_MS),
    /** Back online or in the foreground: forget the pause after a failure. */
    wake: (): void => {
      fails = 0;
      holdUntil = 0;
      schedule(0);
    },
    stop: (): void => {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

let active: ReturnType<typeof createPublisher> | null = null;

/** App boot calls this once. Does nothing in a build without the server. */
export function startSpectatePublishing(): void {
  if (active || !spectateAvailable()) return;
  const publisher = createPublisher({
    run: (ask) => publishOnce(specEnv(), { ask }),
    now: () => Date.now(),
    isHidden: () => document.visibilityState === 'hidden',
  });
  active = publisher;
  addChangeListener((store) => {
    if (store !== 'photos') publisher.changed();
  });
  window.addEventListener('online', publisher.wake);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && publisher.wake());
  publisher.wake();
}

/** An invite was made or someone joined: neither is a repo write, so the screen says so. */
export function kickSpectate(): void {
  active?.changed();
}
