// Phase 146: the symmetry checker (docs/MILESTONE_15_PLAN.md 3.5). A DEV TOOL: not part of the app bundle.
// Opens every route of the running dev server at 360 and 390 px (Premium), with data seeded through the app's own repos,
// collects element rectangles and flags, and runs the pure rules in src/shared/symmetry.ts (loaded through the dev server, so the
// rules are the tested ones). Writes symmetry-report.json and symmetry-report.md into --out (keep it OUTSIDE the project).
//
//   npx vite --port 5199 --host 127.0.0.1 &        # dev server only, never a build
//   node scripts/symmetry-check.mjs --out /some/dir [--base http://127.0.0.1:5199] [--widths 360,390] [--only /progress] [--no-sheets]
//        [--tips on,off] [--text 100,125] [--sheets-all]      (--only warning = just the Today recovery warning)
//
// Phase 171: every route is also read with page tips off and with larger text (root font 125%); sheets are opened only in the
// base pass unless --sheets-all. The Today recovery warning is seeded in its own context with a fixed clock (noon IST today).
//
// Playwright is not a project dependency: it is found in the global node_modules (see docs/BROWSER_CHECK.md).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const flag = (name) => process.argv.includes(`--${name}`);
const OUT = arg('out');
if (!OUT) {
  console.error('usage: node scripts/symmetry-check.mjs --out <dir outside the project>');
  process.exit(2);
}
const BASE = arg('base', 'http://127.0.0.1:5199');
const WIDTHS = arg('widths', '360,390').split(',').map(Number);
const ONLY = arg('only', '');
const SHEETS = !flag('no-sheets');
const SHEETS_ALL = flag('sheets-all');
const TIPS = arg('tips', 'on,off').split(',').map((s) => s !== 'off');
const TEXT = arg('text', '100,125').split(',').map(Number);
const VARIANTS = TIPS.flatMap((tips) => TEXT.map((text) => ({
  tips, text, base: tips && text === 100,
  tags: [...(tips ? [] : ['tips off']), ...(text === 100 ? [] : ['large text'])],
})));
const MAX_BUTTONS = Number(arg('buttons', '4'));
mkdirSync(OUT, { recursive: true });

const requireGlobal = createRequire(join(execSync('npm root -g').toString().trim(), 'x.js'));
const { chromium } = requireGlobal('playwright');
const allow = JSON.parse(readFileSync(join(here, 'symmetry-allow.json'), 'utf8')).entries ?? [];

const DESTRUCTIVE = /delete|remove|clear|reset|erase|discard|sign out|log out|disconnect|wipe|restore|switch|finish|end |end$|stop|quit|cancel|skip|forgot|upload|sync|scan|share|copy|download|export|import|install|back|close|undo/i;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---- page-side helpers (a string so the same code is injected on every page) -------------------------------------------------
const PAGE_LIB = `
window.__sym = (() => {
  const ids = new WeakMap(); let n = 0;
  const pid = (el) => { if (!el) return 'root'; if (!ids.has(el)) ids.set(el, 'p' + (++n)); return ids.get(el); };
  const rectOf = (r) => ({ top: r.top + scrollY, left: r.left + scrollX, width: r.width, height: r.height });
  const label = (el) => {
    const cls = [...el.classList].slice(0, 3).map((c) => '.' + c).join('');
    const txt = (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 28);
    return el.tagName.toLowerCase() + cls + (txt ? ' "' + txt + '"' : '');
  };
  const roleOf = (el) => {
    if (el.matches('.sf-ch-stat')) return 'tile';
    if (el.matches('.sf-chip')) return 'chip';
    if (el.matches('.sf-card, [class*="__card"]')) return 'card';
    if (el.matches('button, [role=button], a.sf-btn')) return 'button';
    if (el.matches('li, .sf-row, [class*="__row"]')) return 'row';
    return null;
  };
  const INTERACTIVE = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=radio], [role=tab], [role=slider]';
  const hiddenEl = (el, r) => {
    if (r.width <= 0 || r.height <= 0) return true;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return true;
    if (el.closest('.sf-sr-only, [aria-hidden=true][class*="sr"]')) return true;
    return false;
  };
  const capture = (root) => {
    root = root || document.body;
    const nodes = []; const tokens = [];
    const all = [root, ...root.querySelectorAll('*')];
    for (const el of all) {
      if (el.closest('script, style, svg') && el.tagName !== 'svg') continue;
      const r = el.getBoundingClientRect();
      if (hiddenEl(el, r)) continue;
      const cs = getComputedStyle(el);
      const role = roleOf(el);
      const interactive = el.matches(INTERACTIVE);
      const ellipsis = cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none');
      const cuts = cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1;
      if (!role && !interactive && !ellipsis && !cuts) continue;
      nodes.push({
        element: label(el), parent: pid(el.parentElement), role, rect: rectOf(r),
        ellipsis: !!ellipsis, overflowX: cs.overflowX, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
        scroller: el.hasAttribute('data-scroll-row') || !!el.closest('[data-scroll-row]'), interactive,
      });
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let tn;
    while ((tn = walker.nextNode())) {
      const par = tn.parentElement;
      if (!par || par.closest('script, style, .sf-sr-only')) continue;
      const pr = par.getBoundingClientRect();
      if (hiddenEl(par, pr)) continue;
      const text = tn.nodeValue || '';
      const re = /[^\\s\\-\u2013\u2014\/]{2,}/g; let m;
      while ((m = re.exec(text))) {
        const rg = document.createRange(); rg.setStart(tn, m.index); rg.setEnd(tn, m.index + m[0].length);
        const rs = [...rg.getClientRects()];
        if (rs.length < 2) continue;
        tokens.push({ element: label(par), text: m[0], rects: rs.map(rectOf) });
      }
    }
    return { nodes, tokens };
  };
  const header = () => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { element: label(el), rect: { top: r.top, left: r.left, width: r.width, height: r.height } }; };
    const shown = (el) => !hiddenEl(el, el.getBoundingClientRect());
    const head = document.querySelector('.sf-subheader');
    const back = head && head.querySelector(':scope > .sf-iconbtn, :scope > .sf-subheader__bar > .sf-iconbtn');
    const actions = head ? [...head.querySelectorAll('.sf-subheader__right button, .sf-subheader__right a')].filter(shown).map(box) : [];
    const tip = document.querySelector('.sf-pagetip');
    if (tip && shown(tip) && tip.getBoundingClientRect().top < 120) actions.push(box(tip));
    const out = { viewportWidth: document.documentElement.clientWidth, actions };
    if (back) out.back = box(back);
    else {
      const title = document.querySelector('.sf-page-title, .sf-st__title, .sf-collapsebar__title');
      if (title && shown(title)) {
        const rg = document.createRange(); rg.selectNodeContents(title);
        const line = rg.getClientRects()[0];
        if (line) out.titleLine = { top: line.top, left: line.left, width: line.width, height: line.height };
      }
    }
    return out;
  };
  const run = async (route, width, root) => {
    const S = await import('/src/shared/symmetry.ts');
    const c = capture(root);
    return S.checkScreen(route, width, c.nodes, c.tokens, root ? undefined : header());
  };
  const buttons = () => [...document.querySelectorAll('button')].filter((b) => {
    const r = b.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || b.disabled || b.closest('nav, [role=dialog], .sf-tour__card')) return false;
    if (b.hasAttribute('aria-pressed') || b.matches('[role=switch], [role=radio], [role=tab]')) return false;
    return true;
  }).map((b, i) => ({ i, text: (b.getAttribute('aria-label') || b.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40) }));
  return { run, buttons, capture };
})();
`;

// ---- seeding through the app's own repos -------------------------------------------------------------------------------------
const SEED = `
(async () => {
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString();
  const { putSession } = await import('/src/data/repos/sessions.ts');
  const slugs = ['barbell-bench-press', 'dumbbell-bench-press', 'dumbbell-forearm-rotation-pronation-supination', 'push-up'];
  const mk = (id, startedAt, slug, done) => ({
    id, clientId: id, startedAt, ...(done ? { endedAt: new Date(Date.parse(startedAt) + 3600000).toISOString() } : {}),
    items: [{ ref: { kind: 'lib', slug }, status: done ? 'done' : 'todo', order: 0,
      sets: done ? [0, 1, 2].map((k) => ({ weightKg: 60 + k * 2.5, reps: 8 + k, tag: 'normal', doneAt: new Date(Date.parse(startedAt) + 600000 * (k + 1)).toISOString() })) : [] }],
  });
  const ids = {};
  for (let i = 0; i < 40; i++) await putSession(mk('seedf' + i, day(i * 2 + 1), slugs[i % 4], true));
  // one huge session so a very large volume number is on screen
  await putSession({ ...mk('seedbig', day(0.5), 'barbell-bench-press', true), items: [{ ref: { kind: 'lib', slug: 'barbell-bench-press' }, status: 'done', order: 0, sets: [{ weightKg: 150000, reps: 10, tag: 'normal', doneAt: day(0.49) }] }] });
  // three open sessions with short, medium and very long exercise names (rule f)
  ids.open = [];
  const t0 = Date.now() - 600000;
  const opens = [['seedo0', 'push-up'], ['seedo1', 'dumbbell-bench-press'], ['seedo2', 'dumbbell-forearm-rotation-pronation-supination']];
  for (const [id, slug] of opens) { await putSession(mk(id, new Date(t0).toISOString(), slug, false)); ids.open.push(id); }
  try {
    const { loadEntries, saveEntry, createGoal } = await import('/src/data/repos/body.ts');
    for (let i = 0; i < 3; i++) {
      const d = new Date(Date.now() - i * 20 * 86400000 + 19800000).toISOString().slice(0, 10);
      await saveEntry({ day: d, weightKg: 78 - i * 0.7, bodyFatPct: 18 - i * 0.4, waistCm: 86 - i });
    }
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    await createGoal({ kind: 'weight', target: 72, start: 78, startDay: today });
  } catch (e) { ids.bodyError = String(e); }
  let routineId = '', dayId = '';
  try {
    const { createAndSave, setActiveRoutine, putRoutine } = await import('/src/data/repos/routines.ts');
    const res = await createAndSave({ name: 'Symmetry check routine', days: 3, weekdays: [0, 2, 4], splitStyle: 'ppl' });
    if (res.ok) {
      const r = res.routine;
      r.days = r.days.map((d, i) => ({ ...d, items: [
        { ref: { kind: 'lib', slug: slugs[i % 4] }, sets: 3, repMin: 8, repMax: 12, restSec: 90 },
        { ref: { kind: 'lib', slug: 'push-up' }, sets: 3, repMin: 8, repMax: 12, restSec: 90 },
      ] }));
      await putRoutine(r); await setActiveRoutine(r.id);
      routineId = r.id; dayId = r.days[0].id;
    }
  } catch (e) { ids.routineError = String(e); }
  let machine = '', muscle = 'chest';
  try {
    const md = await (await fetch('/src/dataset/generated/machines.23564515.json')).json();
    machine = md.rows?.[0]?.[0] || '';
  } catch (e) {}
  // Phase 206: one followed person, a copy of the seeded data, so /compare has two sides. No server is reached.
  let followId = '';
  try {
    const { updateSpectate } = await import('/src/data/repos/spectate.ts');
    const { writeSpecParts } = await import('/src/data/local/spectateDb.ts');
    const { loadFeedRecords } = await import('/src/data/repos/spectateFeed.ts');
    const { buildParts } = await import('/src/shared/spectate/filter.ts');
    followId = 'ab'.repeat(16);
    const person = { linkId: followId, dataKey: new Uint8Array(32), token: 't', myName: 'Me', joinedAt: Date.now(), name: 'Symmetry check person', seenAt: Date.now() };
    await updateSpectate((s) => ({ ...s, follows: [person] }));
    const parts = buildParts({ records: await loadFeedRecords(), since: '2020-01-01', shareName: person.name });
    await writeSpecParts(followId, Object.fromEntries(parts.map((x) => [x.key, { hash: '', t: x.t }])));
  } catch (e) { ids.followError = String(e); }
  return { ...ids, routineId, dayId, machine, muscle, followId, seededAt: Date.now() };
})()
`;

// Phase 171: a routine day planned for today and a heavy workout of the same muscles yesterday evening, so Today shows the warning.
const WARN_SEED = `
(async () => {
  const { createAndSave, setActiveRoutine, putRoutine } = await import('/src/data/repos/routines.ts');
  const { putSession } = await import('/src/data/repos/sessions.ts');
  const ist = new Date(Date.now() + 19800000);
  const res = await createAndSave({ name: 'Warning check routine', days: 2, weekdays: [(ist.getUTCDay() + 6) % 7, (ist.getUTCDay() + 2) % 7].sort((a, b) => a - b), splitStyle: 'ppl' });
  if (!res.ok) return { error: 'routine not created: ' + JSON.stringify(res).slice(0, 100) };
  const r = res.routine;
  const slugs = ['barbell-bench-press', 'push-up'];
  r.days = r.days.map((d) => ({ ...d, items: slugs.map((slug) => ({ ref: { kind: 'lib', slug }, sets: 3, repMin: 8, repMax: 12, restSec: 90 })) }));
  await putRoutine(r); await setActiveRoutine(r.id);
  const start = Math.floor((Date.now() + 19800000) / 86400000) * 86400000 - 19800000 - 2 * 3600000;
  const at = (min) => new Date(start + min * 60000).toISOString();
  await putSession({ id: 'warn0', clientId: 'warn0', startedAt: at(0), endedAt: at(60),
    items: slugs.map((slug, order) => ({ ref: { kind: 'lib', slug }, status: 'done', order,
      sets: [1, 2, 3, 4, 5].map((k) => ({ weightKg: 80, reps: 10, tag: 'normal', doneAt: at(order * 20 + k * 3) })) })) });
  return {};
})()
`;

const fillPath = (p, ctx) =>
  p
    .replace(':slug', ctx.slugFor(p))
    .replace('/session/:id', `/session/${ctx.openId}`)
    .replace('/history/:id', `/history/seedf0`)
    .replace('/routine/:id', `/routine/${ctx.routineId || 'none'}`)
    .replace(':dayId', ctx.dayId || 'none')
    .replace('/muscle/:id', `/muscle/${ctx.muscle}`)
    .replace('/compare/:id', `/compare/${ctx.followId || 'none'}`)
    .replace('/library/muscle/:id', `/library/muscle/${ctx.muscle}`)
    .replace('/atlas/recap/:kind/:ref', '/atlas/recap/session/seedf0')
    .replace('/routines/:slug', '/routines/none');

const notChecked = [];
const findings = [];
const stateFindings = [];

async function newPage(browser, width, fixedTime) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
  if (fixedTime) await ctx.clock.setFixedTime(fixedTime);
  await ctx.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { ...mm(q), matches: true, media: q } : mm(q));
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  await ctx.route(/\/spec_[a-z]+($|\?)/, (r) => r.abort()); // the seeded follow must not be asked about
  const p = await ctx.newPage();
  p.on('pageerror', (e) => notChecked.push(`page error at ${width}px: ${String(e).slice(0, 120)}`));
  await p.goto(`${BASE}/welcome`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 8; i++) {
    const sk = p.locator('button,a').filter({ hasText: /^Skip for now$|^Start training$/ }).first();
    if (!(await sk.count())) break;
    await sk.click({ timeout: 15000 }); // the opening animation covers the button for a few seconds
    await p.waitForTimeout(300);
  }
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const st = p.locator('button').filter({ hasText: /^Skip tour$/ }).first();
  if (await st.count()) { await st.click(); await p.waitForTimeout(300); }
  await p.evaluate(PAGE_LIB);
  return { ctx, p };
}

const go = async (p, path) => {
  await p.evaluate((x) => { history.pushState({}, '', x); window.dispatchEvent(new PopStateEvent('popstate')); }, path);
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 0));
};

/** Page tips and text size for one pass. The "i" must really be there (or gone), or the report says so. */
async function setVariant(p, v, width) {
  await p.evaluate(async (x) => {
    const { setTipsOn } = await import('/src/app/tipsStore.ts');
    await setTipsOn(x.tips);
    document.documentElement.style.fontSize = x.text === 100 ? '' : `${x.text}%`;
  }, v);
  await go(p, '/');
  const has = await p.evaluate(() => !!document.querySelector('.sf-pagetip'));
  if (has !== v.tips) notChecked.push(`${width}px: page tips could not be set ${v.tips ? 'on' : 'off'}`);
}

async function warningState(browser, width) {
  const noon = new Date((Math.floor((Date.now() + 19800000) / 86400000) * 86400000) - 19800000 + 12 * 3600000);
  const { ctx, p } = await newPage(browser, width, noon);
  const seed = await p.evaluate(WARN_SEED);
  if (seed.error) notChecked.push(`${width}px recovery warning: ${seed.error}`);
  for (const v of VARIANTS) {
    await setVariant(p, v, width);
    await go(p, '/train');
    await go(p, '/');
    const route = `/ (recovery warning)${v.tags.length ? ` [${v.tags.join(', ')}]` : ''}`;
    // The welcome-back note takes the same slot: put it away first, then insist on the recovery text itself.
    const later = p.locator('.sf-sc__hint button').filter({ hasText: /^Decide later$/ }).first();
    if (await later.count()) { await later.click(); await p.waitForTimeout(600); }
    if (!(await p.evaluate(() => /still recovering/i.test(document.querySelector('.sf-sc__hint')?.textContent || '')))) {
      notChecked.push(`${route} (${width}px): the recovery warning did not appear`);
      continue;
    }
    findings.push(...(await p.evaluate(([rt, w]) => window.__sym.run(rt, w), [route, width])));
    if (v.base) await p.screenshot({ path: join(OUT, `today-warning-${width}.png`) });
    log(width, route, findings.length);
  }
  await ctx.close();
}

async function main() {
  const browser = await chromium.launch();
  let routes = [];
  for (const width of WIDTHS) {
    if (!ONLY || ONLY === 'warning') await warningState(browser, width);
    if (ONLY === 'warning') continue;
    const { ctx, p } = await newPage(browser, width);
    const seed = await p.evaluate(SEED);
    if (seed.bodyError) notChecked.push(`seed: body data failed (${seed.bodyError.slice(0, 80)})`);
    if (seed.routineError) notChecked.push(`seed: routine failed (${seed.routineError.slice(0, 80)})`);
    if (seed.followError) notChecked.push(`seed: followed copy failed (${seed.followError.slice(0, 80)})`);
    if (!routes.length) {
      routes = await p.evaluate(async () => (await import('/src/app/routes.ts')).ROUTES.filter((r) => !r.devOnly).map((r) => ({ id: r.id, path: r.path, feature: r.feature })));
      log('routes', routes.length);
    }
    const slugOf = (path) => (path.startsWith('/machine') ? seed.machine || 'ab-wheel' : 'dumbbell-bench-press');
    const ctxo = { slugFor: slugOf, openId: seed.open[1], routineId: seed.routineId, dayId: seed.dayId, muscle: seed.muscle, followId: seed.followId };
    // state scenarios (rule f), once per width
    if (!ONLY) {
      const heads = []; const logBtn = [];
      for (let i = 0; i < 3; i++) {
        await go(p, `/session/${seed.open[i]}`);
        const h = await p.evaluate(() => { const e = document.querySelector('.sf-lg__top'); return e ? e.getBoundingClientRect().height : null; });
        heads.push({ state: ['Push-up', 'Dumbbell Bench Press', 'Dumbbell Forearm Rotation (Pronation-Supination)'][i], height: h });
      }
      await go(p, `/session/${seed.open[1]}`);
      for (const k of [0, 12, 60]) {
        await p.evaluate((kk) => { const l = document.querySelector('.sf-wheel__list'); if (l) l.scrollTop = kk * 44; }, k);
        await p.waitForTimeout(500);
        const bh = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Log set$/.test((x.textContent || '').trim())); return b ? b.getBoundingClientRect().height : null; });
        const wv = await p.evaluate(() => { const l = document.querySelector('.sf-wheel__item--on'); return l ? l.textContent.trim() : '?'; });
        logBtn.push({ state: `weight wheel at ${wv}`, height: bh });
      }
      const S = await p.evaluate(async (a) => {
        const m = await import('/src/shared/symmetry.ts');
        return [...m.stateChangeFindings('workout header (.sf-lg__top)', a.heads.filter((x) => x.height !== null)), ...m.stateChangeFindings('Log set button', a.logBtn.filter((x) => x.height !== null))];
      }, { heads, logBtn });
      if (heads.some((x) => x.height === null)) notChecked.push(`${width}px: workout header (.sf-lg__top) not found in one state`);
      if (logBtn.some((x) => x.height === null)) notChecked.push(`${width}px: Log set button not found in one state`);
      for (const f of S) stateFindings.push({ route: '/session/:id (3 states)', width, ...f });
    }
    for (const v of VARIANTS) {
    await setVariant(p, v, width);
    for (const r of routes) {
      if (ONLY && !r.path.startsWith(ONLY)) continue;
      const path = fillPath(r.path, ctxo);
      const tagged = v.tags.length ? `${path} [${v.tags.join(', ')}]` : path;
      if (path.includes(':')) { notChecked.push(`${r.path}: params not filled`); continue; }
      try {
        await go(p, path);
        const loc = await p.evaluate(() => location.pathname);
        if (loc !== path) notChecked.push(`${path} (${width}px): the app moved to ${loc} (feature off, redirect or gate); screen at ${loc} was checked instead`);
        findings.push(...(await p.evaluate(([rt, w]) => window.__sym.run(rt, w), [tagged, width])));
        // Phase 190 (and 192, change mode): the paste pages have two more states, a refused code and a preview with unsettled lines
        if (r.path.endsWith('/ai/paste')) {
          const parent = path.replace(/\/paste$/, '');
          const bad = 'SFAI1\nNAME|x\nDAY|D1|Push|monday\nEX|plank|0|30|60|\nEND|1';
          const good = 'SFAI1\nNAME|Push Pull Legs\nDAY|D1|Push|mon,thu\nEX|barbell-bench-press|4|6-10|150|pause on chest\nEX|my:landmine-press|3|8-12|90|\nEX|barbell-bench-pres|3|8|90|\nEX|nothing-like-it|3|8|90|\nCX|landmine-press|Landmine Press|strength|rocket|front_delts|triceps|-\nEND|4';
          for (const [state, code] of [['refused', bad], ['preview', good]]) {
            await go(p, parent);
            await go(p, path);
            await p.locator('#ai-code').fill(code);
            await p.locator('button').filter({ hasText: /^Check plan$/ }).click({ timeout: 3000 });
            await p.waitForTimeout(500);
            findings.push(...(await p.evaluate(([rt, w]) => window.__sym.run(rt, w), [`${tagged} [${state}]`, width])));
          }
          await go(p, parent);
          await go(p, path);
        }
        // Phase 194: the photo sheet and the unsaved switches it leads to; the change page with the last 7 days on
        const also = async (state, root) => findings.push(...(await p.evaluate(([rt, w, r]) => window.__sym.run(rt, w, r ? document.querySelector(r) : undefined), [`${tagged} [${state}]`, width, root ?? null])));
        if (r.path.endsWith('/ai/machines')) {
          await p.locator('button').filter({ hasText: /^Use gym photos$/ }).click({ timeout: 3000 });
          await p.waitForTimeout(500);
          await also('photo sheet', '[role=dialog]:not(.sf-tour__card)');
          await p.locator('#ai-gym-code').fill('SFGYM1|olympic-flat-bench,cable-crossover,rocket');
          await p.locator('button').filter({ hasText: /^Check switches$/ }).click({ timeout: 3000 });
          await p.waitForTimeout(500);
          await also('unsaved switches');
          await go(p, '/routines/ai');
          await go(p, path);
        }
        if (/\/routine\/[^/]+\/ai$/.test(path)) {
          await p.locator('[role=switch]').filter({ hasText: 'Include my last 7 days' }).click({ timeout: 3000 });
          await p.waitForTimeout(800);
          await also('last 7 days');
          await go(p, '/routines');
          await go(p, path);
        }
        if (SHEETS && (v.base || SHEETS_ALL)) {
          const btns = (await p.evaluate(() => window.__sym.buttons())).filter((b) => b.text && !DESTRUCTIVE.test(b.text)).slice(0, MAX_BUTTONS);
          for (const b of btns) {
            try {
              await go(p, path);
              const el = p.locator('button').filter({ hasText: b.text.slice(0, 20) }).first();
              if (!(await el.count())) continue;
              await el.click({ timeout: 2000 });
              await p.waitForTimeout(600);
              const open = await p.evaluate(() => !!document.querySelector('[role=dialog]:not(.sf-tour__card)'));
              if (open) {
                findings.push(...(await p.evaluate(([rt, w]) => window.__sym.run(rt, w, document.querySelector('[role=dialog]:not(.sf-tour__card)')), [`${path} [sheet: ${b.text}]${v.tags.length ? ` [${v.tags.join(', ')}]` : ''}`, width])));
              }
            } catch (e) { /* a button that cannot be pressed is simply skipped */ }
          }
        }
        log(width, tagged, findings.length);
      } catch (e) {
        notChecked.push(`${path} (${width}px): ${String(e).slice(0, 100)}`);
      }
    }
    }
    await ctx.close();
  }
  if (VARIANTS.length > 1 && SHEETS && !SHEETS_ALL) notChecked.push('sheets with tips off or larger text (use --sheets-all)');
  notChecked.push('gym mode (connected screens need a real gym link: only the standalone version of /gym routes was reached)', 'a real phone, iPhone Safari, lb mode, 320 px');
  // dedupe, allow-list and markdown are the pure functions of src/shared/symmetry.ts, loaded through the dev server
  const rp = await browser.newPage();
  await rp.goto(`${BASE}/welcome`, { waitUntil: 'domcontentloaded' });
  const rep = await rp.evaluate(async ([raw, allowList, nc]) => {
    const S = await import('/src/shared/symmetry.ts');
    const d = S.dropRepeats(S.dedupe(raw));
    const { open, allowed } = S.applyAllow(d, allowList);
    return { open, allowed, md: S.toMarkdown(open, [...new Set(nc)], allowed.length) };
  }, [[...findings, ...stateFindings], allow, notChecked]);
  await browser.close();
  writeFileSync(join(OUT, 'symmetry-report.json'), JSON.stringify({ open: rep.open, allowed: rep.allowed, notChecked: [...new Set(notChecked)] }, null, 1));
  writeFileSync(join(OUT, 'symmetry-report.md'), rep.md);
  const per = {};
  for (const f of rep.open) per[f.rule] = (per[f.rule] ?? 0) + 1;
  log('open findings', rep.open.length, per, 'allow-listed', rep.allowed.length, '->', join(OUT, 'symmetry-report.md'));
}
main().catch((e) => { console.error(e); process.exit(1); });
