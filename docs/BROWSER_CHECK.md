# BROWSER_CHECK: how to look at a page in the sandbox in ONE go (learned in Phase 96)

Use this for the single targeted browser check a phase allows. Do NOT run `vite build`, preview or lighthouse. Dev server only. Playwright and Chromium are pre-installed (never run `playwright install`). `node_modules` is absent in the zip: run `npm ci --no-audit --no-fund --silent` once, in the background, while you write code.

## The three traps (this is what cost tools before)
1. **Install gate:** nothing renders in a plain browser. Fake the installed state with an init script that makes `matchMedia('(display-mode: standalone)')` return `matches: true` (see script).
2. **First-run onboarding:** a fresh browser profile redirects every URL to `/welcome`. Skip it with exact-text buttons: click `Skip for now` repeatedly, then `Start training` (about 5 clicks), THEN `goto` the page you want. Use exact text (`/^Skip for now$|^Start training$/`); a loose filter like Continue/Done hangs the loop. Do it once per new browser context (each context is a fresh profile).
3. **Playwright path:** the project has no playwright; run with `NODE_PATH=$(npm root -g) node check.js`. Keep the script OUTSIDE the project (scratchpad). Save screenshots outside the project too.

## Steps
```bash
cd <project> && (npx vite --port 5199 --host 127.0.0.1 > ../vite.log 2>&1 &) ; sleep 6
NODE_PATH=$(npm root -g) timeout 100 node ../check.js
pkill -f "vite --port"        # always stop the server
```

## check.js skeleton (edit the URL and the actions)
```js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[360, 800], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { ...mm(q), matches: true, media: q } : mm(q));
      Object.defineProperty(navigator, 'standalone', { value: true });
    });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto('http://127.0.0.1:5199/welcome', { waitUntil: 'networkidle' });
    for (let i = 0; i < 8; i++) {
      const sk = p.locator('button,a').filter({ hasText: /^Skip for now$|^Start training$/ }).first();
      if (!(await sk.count())) break;
      await sk.click({ timeout: 3000 }); await p.waitForTimeout(400);
    }
    await p.goto('http://127.0.0.1:5199/<the route>', { waitUntil: 'networkidle' });
    // ...do the main action, e.g. await p.click('[role=radio]:has-text("Classic")');
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await p.screenshot({ path: `../shots/<name>-${w}.png` });   // outside the project
    console.log(w, { overflow, errs });
    await ctx.close();
  }
  await b.close();
})();
```
Handy selectors: Segmented = `[role=radio]`, Toggle/Switch = `[role=switch]` (`aria-checked`), collapsible bar = `button.sf-sec__bar[aria-expanded]`. The style switches are root attributes `data-ux-<key>` (Phase 96); to test Classic click Settings -> Appearance -> Classic or set `localStorage['sf.ux']='000000000'` before load.
Only claim what the script printed. A dev-server check is NOT a phone: keep the standing gaps.

## The symmetry checker (Phase 146): `scripts/symmetry-check.mjs`
A repeatable sweep over EVERY route (from `src/app/routes.ts`, params filled from seeded data) at 360 and 390 px, Premium, plus the sheets that open from a button (up to 4 safe buttons per route; labels like delete, reset, finish, sign out are never pressed). It seeds through the app's own repos (finished and open sessions, body readings, a goal, a routine), collects rectangles and runs the pure rules of `src/shared/symmetry.ts` (loaded through the dev server): (a) equal sibling size in a row, (b) a word or number broken across lines (hyphens and slashes are allowed break points), (c) ellipsis or clamp, (d) content clipped sideways outside a `data-scroll-row`, (e) tap target under 44 px, (f) one screen in three states keeping one height (workout header over 3 exercise names, Log set button over 3 weights).
```bash
cd <project> && (npx vite --port 5199 --host 127.0.0.1 > ../vite.log 2>&1 &) ; sleep 6     # dev server only, never a build
nohup node scripts/symmetry-check.mjs --out /tmp/somewhere/outside/the/project > /tmp/somewhere/run.log 2>&1 &   # about 15 minutes: run in the background, poll the log
pkill -f "vite --port"
```
Phase 171 added: rule (g) header buttons (44 px boxes, one centre line, 12 px edges, 8 px apart; "i" included), passes with tips off and root font 125% (`--tips on,off --text 100,125`; sheets only in the base pass unless `--sheets-all`; findings a variant repeats are dropped), and the Today recovery warning (`--only warning`, fixed clock). A full run is far longer than one 5-minute command: run it in `--only` chunks.
Output in `--out`: `symmetry-report.md` (table: route, width, rule, element, expected, found) and `symmetry-report.json` (open, allowed, not checked). Options: `--only /progress` (one route prefix), `--widths 360`, `--no-sheets`, `--buttons 2`. Intentional exceptions go in `scripts/symmetry-allow.json`, each with a written reason (an entry without one is ignored). An intended sideways row carries `data-scroll-row`. Playwright is read from the global node_modules (not a project dependency). Full-page loads show the tour, so the script skips it and moves between routes inside the app (pushState).
