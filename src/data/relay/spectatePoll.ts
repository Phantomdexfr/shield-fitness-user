// When to fetch (Phase 201): only while the view of that person is open and visible. At once on open and on return to
// the foreground, then every 10 s during their workout, else every 30 s, with a growing pause after errors.
// The view (Phase 202) calls `watchFollow` and the returned function when it closes.

import { RelayError, type RelayErrorCode } from './client';
import { specEnv } from './spectateFlow';
import { syncFollow, type SyncResult } from './spectateSync';

export const LIVE_MS = 10_000;
export const IDLE_MS = 30_000;
export const MAX_PAUSE_MS = 5 * 60_000;

export type WatchState = SyncResult | { state: 'error'; code: RelayErrorCode };

export interface PollDeps {
  run: () => Promise<SyncResult>;
  isHidden: () => boolean;
  onState: (s: WatchState) => void;
}

export function createPoller({ run, isHidden, onState }: PollDeps) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let stopped = false;
  let fails = 0;

  const pause = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };

  const tick = async (): Promise<void> => {
    pause();
    if (stopped || running || isHidden()) return;
    running = true;
    let delay: number;
    let state: WatchState;
    try {
      state = await run();
      fails = 0;
      if (state.state === 'ended') stopped = true;
      delay = state.state === 'ok' ? (state.live ? LIVE_MS : IDLE_MS) : MAX_PAUSE_MS;
    } catch (e) {
      state = { state: 'error', code: e instanceof RelayError ? e.code : 'server' };
      delay = Math.min(MAX_PAUSE_MS, IDLE_MS * 2 ** fails++);
    }
    running = false;
    if (!stopped && !isHidden()) timer = setTimeout(() => void tick(), delay);
    onState(state);
  };

  return {
    /** On open, on return to the foreground and when the network is back. */
    wake: (): void => void tick(),
    pause,
    stop: (): void => {
      stopped = true;
      pause();
    },
  };
}

/** Starts fetching one followed person. Returns the function that stops it. */
export function watchFollow(linkId: string, onState: (s: WatchState) => void): () => void {
  const poller = createPoller({ run: () => syncFollow(specEnv(), linkId), isHidden: () => document.visibilityState === 'hidden', onState });
  const visibility = () => (document.visibilityState === 'visible' ? poller.wake() : poller.pause());
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('online', poller.wake);
  poller.wake();
  return () => {
    poller.stop();
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('online', poller.wake);
  };
}
