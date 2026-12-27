import { render } from 'preact';
import './ui/styles/index.css';
import { detectInstallState } from './pwa/installGate';
import { installNavIndex } from './app/navBack';
import { captureInstallPrompt, readInstallEnv } from './pwa/prompt';
import { takeSwitched, viewingId } from './data/local/view';

const root = document.getElementById('app')!;
captureInstallPrompt();

// Phase 82: iOS Safari ignores `user-scalable=no`; stop its pinch gesture events (once, non-passive so preventDefault counts).
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

// Phase 133: no long-press menu (Copy / Select all / Web search) outside text fields and `.sf-selectable` (same allow-list as base.css).
document.addEventListener('contextmenu', (e) => {
  const el = e.target instanceof Element ? e.target : null;
  if (el?.closest("input, textarea, [contenteditable]:not([contenteditable='false']), .sf-selectable")) return;
  e.preventDefault();
});
// Phase 133: images cannot be dragged or long-press saved (Preact drops `draggable={false}`, so one global block covers every <img>).
document.addEventListener('dragstart', (e) => {
  if (e.target instanceof HTMLImageElement) e.preventDefault();
});

// Dev builds only: `?bypass-gate` skips the install gate (the branch is removed from production builds).
const bypass = import.meta.env.DEV && new URLSearchParams(location.search).has('bypass-gate');
// The worker registers in the browser tab too: Android only offers install when one is active.
void import('./pwa/update').then((m) => m.registerServiceWorker(import.meta.env.BASE_URL));

const state = bypass ? 'installed' : detectInstallState(readInstallEnv());

if (state === 'installed') {
  // Phase 149: the opening animation plays over the empty #splash overlay while the app loads behind it (Classic: the player just removes the overlay).
  // Phase 176: it waits (500 ms at most) for the appearance settings, so the app's Motion = Reduced is on the page before the player decides.
  const appearance = import('./app/appearance').then((m) => m.loadAppearance()).catch(() => undefined);
  // Phase 202: no opening animation when the load is only the Mine / theirs switch.
  const viewing = viewingId();
  if (takeSwitched() || viewing) document.getElementById('splash')?.remove();
  else
    void Promise.all([import('./ui/splash/player'), Promise.race([appearance, new Promise((done) => setTimeout(done, 500))])])
      .then(([m]) => m.startSplash())
      .catch(() => document.getElementById('splash')?.remove());
  // The router, dataset and any gym client load only after this point.
  // Phase 202: in a view nothing of the person's own runs (gym, backup, publishing): the database on screen is theirs.
  if (!viewing) {
    // The cached gym policy (none in standalone). Reads the device only; no network.
    void import('./data/repos/gymPolicy').then((m) => m.initGymPolicy()).then(() => import('./data/gym/link')).then((m) => m.initGymLink()).catch(() => undefined);
    // Phase 78: a phone in free backup mode restarts its backup runtime. Standalone: reads one stored row and stops.
    void import('./data/gym/freeBoot').then((m) => m.initFreeBackup()).catch(() => undefined);
    // Phase 200: sends the changes to spectators. With nobody invited it reads one stored row and sends nothing.
    void import('./data/relay/spectateTriggers').then((m) => m.startSpectatePublishing()).catch(() => undefined);
  }
  // A view of someone who is no longer followed goes back to Mine before anything reads.
  const ready = viewing
    ? import('./data/repos/spectateView').then(async (m) => {
        if (await m.canView(viewing).catch(() => false)) return true;
        m.openView(null, import.meta.env.BASE_URL, true);
        return false;
      })
    : Promise.resolve(true);
  void Promise.all([import('./app/Shell'), ready]).then(([{ Shell }, ok]) => {
    if (!ok) return;
    installNavIndex();
    render(<Shell base={import.meta.env.BASE_URL} isDev={import.meta.env.DEV} />, root);
  });
} else {
  document.getElementById('splash')?.remove(); // the install gate is not an installed app: no opening animation
  void import('./pwa/InstallGate').then(({ InstallGate }) => render(<InstallGate state={state} />, root));
}
