import { useEffect, useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { t, type StringKey } from '../i18n';
import { Icon, PageIcon, type IconName } from '../ui/components';
import { useUx } from '../ui/useUx';
import { viewingId } from '../data/local';
import { resolveFeature } from '../app/flags';
import { spectateAvailable } from '../data/relay/spectateClient';
import { Crest } from './badges/Crest';
import { loadMeProfile, type MeProfile } from '../data/repos/meProfile';
import { friendlyDay } from '../shared/dates';
import { displayName, type RecentChip } from '../shared/meProfile';
import { LINE_STEPS } from '../shared/fitText';
import { useFitText } from '../ui/useFitText';

interface MeLink {
  to: string;
  key: StringKey;
  icon: IconName;
  feature: string | null;
  /** shown when ANY of these is on (used by the gym area) */
  anyOf?: string[];
}

/** The Me tab: one list of where your own things live. A link whose feature is off is not shown. */
export const ME_LINKS: readonly MeLink[] = [
  { to: '/history', key: 'me.history', icon: 'check', feature: 'flexible_session' },
  { to: '/progress', key: 'me.progress', icon: 'barbell', feature: 'progress_charts' },
  { to: '/progress/records', key: 'me.records', icon: 'plus-square', feature: 'pr_board' },
  { to: '/progress/recap', key: 'me.recap', icon: 'image', feature: 'year_review' },
  { to: '/progress/photos', key: 'me.photos', icon: 'image', feature: 'progress_photos' },
  { to: '/goals', key: 'me.goals', icon: 'check', feature: 'goals' },
  { to: '/progress/body', key: 'me.body', icon: 'person-simple', feature: 'body_stats' },
  { to: '/intake', key: 'me.intake', icon: 'plus', feature: 'intake' },
  { to: '/profile/muscles', key: 'me.badges', icon: 'user-circle', feature: 'muscle_badges' },
  { to: '/spectate', key: 'me.spectate', icon: 'user-circle', feature: 'spectate' },
  { to: '/gym', key: 'me.gym', icon: 'user-circle', feature: null, anyOf: ['membership', 'attendance_qr', 'inbox', 'requests'] },
  { to: '/settings', key: 'me.settings', icon: 'info', feature: null },
];

/** Phase 204: the rows a view shows. The others edit, share or reach a gym. */
const VIEW_LINKS: ReadonlySet<string> = new Set(['/history', '/progress', '/progress/records', '/progress/recap', '/goals', '/progress/body', '/intake', '/profile/muscles']);

/** Premium layout: the list is cut into three groups where these rows start (no labels, just space between groups). */
const GROUP_STARTS: ReadonlySet<string> = new Set(['/goals', '/gym']);

export function splitMeGroups<T extends { to: string }>(links: readonly T[]): T[][] {
  const out: T[][] = [];
  for (const l of links) {
    if (out.length === 0 || GROUP_STARTS.has(l.to)) out.push([]);
    out[out.length - 1]!.push(l);
  }
  return out;
}

/** Phase 139-a: one equal cell of "Recent workouts". The name sits in a three-line slot (shrinks to 14 px first), the day in a one-line slot, so every cell is the same size. */
function RecentCell({ r, today, words }: { r: RecentChip; today: string; words: { today: string; yesterday: string } }) {
  const name = r.name || t('fs.train.free');
  const fit = useFitText<HTMLSpanElement>({ parts: [name], lines: 3, steps: LINE_STEPS });
  return (
    <li class="sf-meprof__chip">
      <span ref={fit.ref} class="sf-meprof__cname" style={{ fontSize: `${fit.px}px` }}>{name}</span>
      <span class="sf-meprof__cday">{friendlyDay(r.day, today, words)}</span>
    </li>
  );
}

/** Phase 124 (Premium): who you are and how you have trained lately. Reads what other screens already show: name, overall badge tier, weekly streak, last 3 workouts. */
function ProfileHeader() {
  const [p, setP] = useState<MeProfile | null>(null);
  useEffect(() => {
    let live = true;
    void loadMeProfile().then((v) => live && setP(v), () => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!p) return null;
  const words = { today: t('date.today'), yesterday: t('date.yesterday') };
  return (
    <section class="sf-meprof" aria-label={t('me.profile.fallback')} data-hook="me-profile">
      <div class="sf-meprof__top">
        <div class="sf-meprof__who">
          <strong class="sf-meprof__name">{p.name ? displayName(p.name) : t('me.profile.fallback')}</strong>
          <span class="sf-meprof__line">{p.streak > 0 ? t('me.profile.streak', { n: p.streak }) : t('me.profile.streak.none')}</span>
        </div>
        <div class="sf-meprof__rank">
          {p.tier !== null ? <Crest tier={p.tier} size="sm" /> : <span class="sf-meprof__line">{t('me.profile.rank.none')}</span>}
        </div>
      </div>
      <h2 class="sf-sec__label">{t('me.profile.recent')}</h2>
      {p.recent.length === 0 ? (
        <p class="sf-meprof__line">{t('me.profile.none')}</p>
      ) : (
        <ul class="sf-meprof__chips sf-grid-eq" style={{ '--cols': 3 }}>
          {p.recent.map((r) => (
            <RecentCell key={r.id} r={r} today={p.today} words={words} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function MePage() {
  const premium = useUx('layout') === 'premium';
  // Spectate is Premium only and needs the build's server.
  const viewing = !!viewingId();
  const shown = ME_LINKS.filter((l) => (!viewing || VIEW_LINKS.has(l.to)) && (l.to !== '/spectate' || (premium && spectateAvailable())) && (l.anyOf ? l.anyOf.some((k) => resolveFeature(k)) : l.feature === null || resolveFeature(l.feature)));
  const item = (l: MeLink) => (
    <li key={l.to}>
      <Link href={l.to} class="sf-st__group">
        <PageIcon id={l.key} classic={l.icon} />
        <span class="sf-st__text"><span class="sf-st__name">{t(l.key)}</span></span>
        <span class="sf-st__caret" aria-hidden="true"><Icon name="caret-right" /></span>
      </Link>
    </li>
  );
  return (
    <section class="sf-page-body sf-st">
      <h1 class="sf-st__title">{t('page.me.title')}</h1>
      {premium && <ProfileHeader />}
      {premium ? (
        <div class="sf-groups">
          {splitMeGroups(shown).map((g) => (
            <ul key={g[0]!.to} class="sf-st__list">{g.map(item)}</ul>
          ))}
        </div>
      ) : (
        <ul class="sf-st__list">{shown.map(item)}</ul>
      )}
    </section>
  );
}
