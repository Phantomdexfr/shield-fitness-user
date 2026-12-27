import { Link, Route, Router, Switch, useLocation, useRouter } from 'wouter-preact';
import { matchRoute } from 'wouter-preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { EmptyState, Icon, ToastHost, cx, showToast } from '../ui/components';
import { useTitleCollapsed } from '../ui/components/SubPageHeader';
import type { PageDir } from '../ui/components/motion';
import { useUx } from '../ui/useUx';
import { NotFound } from '../pages/NotFound';
import { t } from '../i18n';
import { UpdateToast } from '../pwa/UpdateToast';
import { Tour } from '../ui/components/Tour';
import { PageTip } from '../ui/components/PageTip';
import { redirectExempt } from '../shared/onboarding';
import { useFeature } from './flags';
import { TABS, activeRoutes, type RouteDef } from './routes';
import { navIndex } from './navBack';
import { consumePageDir, setTabDrag, useSwipeBack, useTabSwipe } from './pageMotion';
import { watchTransition } from './tabMotion';
import { TimerBar } from './TimerBar';
import { takeEnded, viewingId } from '../data/local';
import { openView } from '../data/repos/spectateView';
import { ViewBanner, ViewSwitch } from '../pages/spectate/ViewBar';
import { viewAllows } from './viewMode';

const TAB_PATHS: readonly string[] = TABS.map((tab) => tab.path);

/** wouter wants a base without a trailing slash; Vite's BASE_URL has one. */
export function normaliseBase(base: string): string {
  const b = base.replace(/\/+$/, '');
  return b === '/' ? '' : b;
}

function useActiveTab(routes: RouteDef[]) {
  const [location] = useLocation();
  const router = useRouter();
  for (const r of routes) {
    const [ok] = matchRoute(router.parser, r.path, location);
    if (ok) return r.tab;
  }
  return undefined;
}

export function TabBar({ routes }: { routes: RouteDef[] }) {
  const active = useActiveTab(routes);
  const ux = useUx('tabbar');
  const index = TABS.findIndex((tab) => tab.id === active);
  // Phase 140-a: the Light look stretches the gold pill while it travels to the new tab (squash and stretch). Off and Classic do nothing.
  const pill = useRef<HTMLSpanElement>(null);
  const prev = useRef(index);
  useEffect(() => {
    const from = prev.current;
    prev.current = index;
    setTabDrag(null); // a swipe that committed: the marker now glides from where the finger left it to the new tab
    if (from !== index) watchTransition();
    const el = pill.current;
    if (!el || from < 0 || index < 0 || from === index || document.documentElement.dataset.tabLook === 'off') return;
    if (typeof el.animate !== 'function') return;
    const far = Math.min(Math.abs(index - from), 3);
    el.animate(
      [
        { transform: 'scale(1, 1)' },
        { transform: `scale(${1 + 0.35 * far}, 0.86)`, offset: 0.4 },
        { transform: 'scale(0.96, 1.04)', offset: 0.75 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: 360, easing: 'ease-out' },
    );
  }, [index]);
  return (
    <nav class="sf-tabbar" aria-label={t('tab.nav')}>
      {/* Premium (ux.tabbar): a gold indicator that slides to the active tab. Classic renders no indicator. */}
      {ux === 'premium' && index >= 0 && <span class="sf-tabbar__ind" aria-hidden="true" style={`--tab-i:${index};--tab-n:${TABS.length}`}><span ref={pill} class="sf-tabbar__pill" /><span class="sf-tabbar__goo"><span class="sf-tabbar__blob sf-tabbar__blob--tail" /><span class="sf-tabbar__blob sf-tabbar__blob--head" /></span></span>}
      {/* The goo filter of the Liquid look: blur, then a hard alpha contrast so two close blobs merge and pull apart. Drawn once, takes no space. */}
      {ux === 'premium' && (
        <svg class="sf-tabbar__defs" width="0" height="0" aria-hidden="true" focusable="false">
          <defs>
            <filter id="sf-goo" x="-10%" y="-40%" width="120%" height="180%" color-interpolation-filters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" />
            </filter>
          </defs>
        </svg>
      )}
      {TABS.map((tab) => (
        <Link key={tab.id} href={tab.path} replace class={cx('sf-tabbar__item', active === tab.id && 'is-active')} aria-current={active === tab.id ? 'page' : undefined} data-tour={`tab-${tab.id}`}>
          <Icon name={tab.icon} weight={active === tab.id ? 'fill' : 'regular'} size={24} />
          <span class="sf-tabbar__label">{t(tab.labelKey)}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Premium (ux.headers): top-level pages keep their large title (a plain h1); once it scrolls away a small frosted bar shows it. Sub-pages with SubPageHeader own their sticky bar, so this one stays off there. Out of flow: no layout shift. */
export function CollapsedTitleBar() {
  const ux = useUx('headers');
  const [location] = useLocation();
  const collapsed = useTitleCollapsed();
  const [title, setTitle] = useState('');
  useEffect(() => {
    if (!collapsed) return;
    const own = document.querySelector('.sf-page .sf-subheader') !== null;
    setTitle(own ? '' : (document.querySelector('.sf-page h1')?.textContent ?? ''));
  }, [collapsed, location]);
  if (ux !== 'premium' || location === '/welcome') return null;
  return <div class={collapsed && title ? 'sf-collapsebar is-on' : 'sf-collapsebar'} data-title={title} aria-hidden="true" />;
}

/** A switched-off feature behaves like a missing page. */
function Gate({ route, params }: { route: RouteDef; params: Record<string, string> }) {
  const on = useFeature(route.feature);
  const C = route.component;
  const { base } = useRouter();
  if (viewingId() && !viewAllows(route.id, params)) {
    return <EmptyState icon="warning" title={t('sp.view.closed')} actionLabel={t('sp.view.back')} onAction={() => openView(null, `${base}/`)} />;
  }
  return on ? <C params={params} /> : <NotFound />;
}

/** Phase 85: a fresh install opens /welcome once (an older install is marked done silently). Deep links that open on purpose are left alone. */
function useFirstRun() {
  const [location, navigate] = useLocation();
  useEffect(() => {
    if (viewingId() || redirectExempt(location)) return;
    let live = true;
    void import('../data/repos/onboarding')
      .then((m) => m.decideOnboarding(Date.now()))
      .then((d) => {
        if (live && d === 'run') navigate('/welcome', { replace: true });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // Decided once per visit to the app, not on every page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Pages({ routes, rev }: { routes: RouteDef[]; rev: number }) {
  const [location, navigate] = useLocation();
  useFirstRun();
  const motion = useUx('motion');
  useSwipeBack();
  // Phase 127: swipe between tabs (Premium motion only; sub-pages have no tab, so they get none).
  const goTab = useCallback((path: string) => navigate(path, { replace: true }), [navigate]);
  useTabSwipe(TAB_PATHS.indexOf(location), TAB_PATHS, goTab); // only an exact tab path: /session/:id and other sub-pages are -1
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  // Premium (ux.motion): how this page arrived (push / pop / none / swipe / vt), read from the in-app history counter once per location.
  const seen = useRef({ loc: location, idx: navIndex(), dir: 'none' as PageDir });
  if (seen.current.loc !== location) {
    seen.current = { loc: location, idx: navIndex(), dir: consumePageDir(seen.current.idx, navIndex()) };
  }
  return (
    <div class="sf-page" key={`${location}#${rev}`} data-dir={motion === 'premium' ? seen.current.dir : undefined}>
      <Switch>
        {routes.map((r) => (
          <Route key={r.id} path={r.path}>
            {(params: Record<string, string>) => <Gate route={r} params={params} />}
          </Route>
        ))}
        <Route>
          <NotFound />
        </Route>
      </Switch>
    </div>
  );
}

/** The welcome flow is full screen: no tab bar there. */
function TabBarUnlessWelcome({ routes }: { routes: RouteDef[] }) {
  const [location] = useLocation();
  return location === '/welcome' ? null : <TabBar routes={routes} />;
}

export function Shell({ base, isDev }: { base: string; isDev: boolean }) {
  const routes = activeRoutes(isDev);
  const viewing = viewingId();
  // Phase 202: goes up when new data of the viewed person arrives, so the page reads again.
  const [rev, setRev] = useState(0);
  const changed = useCallback(() => setRev((n) => n + 1), []);
  useEffect(() => {
    if (takeEnded()) showToast(t('sp.view.ended'));
  }, []);
  return (
    <Router base={normaliseBase(base)}>
      <div class={cx('sf-shell', viewing && 'is-viewing')}>
        <main class="sf-shell__main">
          <ViewSwitch base={base} rev={rev} />
          <Pages routes={routes} rev={rev} />
        </main>
        {viewing ? <ViewBanner linkId={viewing} base={base} onChanged={changed} /> : <TimerBar />}
        <CollapsedTitleBar />
        <TabBarUnlessWelcome routes={routes} />
        <ToastHost />
        <UpdateToast />
        {!viewing && <PageTip />}
        {!viewing && <Tour />}
      </div>
    </Router>
  );
}
