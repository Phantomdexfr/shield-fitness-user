// Phase 202: the Mine / theirs switch (top of Today, only when you watch someone) and the banner that stays on every
// screen of a view. Also runs the fetching while a view is open.
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { useFeature } from '../../app/flags';
import { Row, RowGroup, Segmented, Sheet, showToast } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { viewingId } from '../../data/local';
import { listWatched, noteWatched, openView, watchView, type Watched } from '../../data/repos/spectateView';
import { copyAge } from '../../shared/spectate/view';

const nameOf = (w: Watched | undefined): string => w?.name ?? t('sp.view.theirs');

/** `rev` goes up when new data arrived, which may bring the name. */
export function ViewSwitch({ base, rev }: { base: string; rev: number }) {
  const [location] = useLocation();
  const viewing = viewingId();
  const premium = useUx('layout') === 'premium';
  const on = useFeature('spectate');
  const [list, setList] = useState<Watched[]>([]);
  const [picking, setPicking] = useState(false);
  const atToday = location === '/';
  useEffect(() => {
    if (atToday) void listWatched().then(setList, () => setList([]));
  }, [atToday, rev]);
  // In a view the way back is always there, whatever the look or the switches say.
  if (!atToday || !list.length || (!viewing && !(premium && on))) return null;
  const shown = list.find((w) => w.linkId === viewing) ?? (list.length === 1 ? list[0] : undefined);
  const pick = (v: 'mine' | 'theirs') => {
    if (v === 'mine') return viewing ? openView(null, base) : undefined;
    if (list.length > 1) return setPicking(true);
    if (!viewing) openView(list[0]!.linkId, base);
  };
  return (
    <div class="sf-viewswitch">
      <Segmented
        label={t('sp.view.switch')}
        value={viewing ? 'theirs' : 'mine'}
        onChange={pick}
        options={[
          { value: 'mine', label: t('sp.view.mine') },
          { value: 'theirs', label: shown ? nameOf(shown) : t('sp.view.others') },
        ]}
      />
      <Sheet open={picking} onClose={() => setPicking(false)} title={t('sp.view.pick')}>
        <RowGroup>
          {list.map((w) => (
            <Row key={w.linkId} label={nameOf(w)} onPress={() => (w.linkId === viewing ? setPicking(false) : openView(w.linkId, base))} />
          ))}
        </RowGroup>
      </Sheet>
    </div>
  );
}

/** `onChanged`: new data arrived, so the page on screen should read again. */
export function ViewBanner({ linkId, base, onChanged }: { linkId: string; base: string; onChanged: () => void }) {
  const [who, setWho] = useState<Watched | undefined>();
  const [updateApp, setUpdateApp] = useState(false);
  /** Said once per followed person, for as long as that first view is open. */
  const [intro, setIntro] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    void listWatched().then((l) => {
      const w = l.find((x) => x.linkId === linkId);
      setWho((cur) => cur ?? w);
      if (w && !w.told) {
        setIntro(true);
        void noteWatched(linkId, { told: true });
      }
    });
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    const stop = watchView(linkId, (s, w) => {
      if (s.state === 'ended') return openView(null, base, true);
      setWho(w);
      setNow(Date.now());
      if (s.state !== 'error') setUpdateApp(s.state === 'update_app');
      if (s.state === 'ok' && s.changed) onChanged();
    });
    return () => {
      clearInterval(clock);
      stop();
    };
  }, [linkId]);
  // A write that reached the data layer anyway: say that nothing happened.
  useEffect(() => {
    const refused = (e: PromiseRejectionEvent) => {
      if ((e.reason as Error | undefined)?.name !== 'ReadOnlyViewError') return;
      e.preventDefault();
      showToast(t('sp.view.refused'));
    };
    window.addEventListener('unhandledrejection', refused);
    return () => window.removeEventListener('unhandledrejection', refused);
  }, []);
  const age = who?.seenAt ? copyAge(who.seenAt, now) : undefined;
  const when = !age ? t('sp.view.waiting') : age.unit === 'now' ? t('sp.view.now') : t(`sp.view.${age.unit}`, { n: age.n });
  return (
    <div class="sf-viewbar" role="status">
      <span>{who?.name ? t('sp.view.banner', { name: who.name, when }) : t('sp.view.banner.noname', { when })}</span>
      {updateApp && <span>{t('sp.view.updateapp')}</span>}
      {intro && <span>{t('sp.view.period')}</span>}
    </div>
  );
}
