// The two lists on `/spectate` and ending a link (Phase 205, M20 mockups 1 and 6). The page places the pieces.
// Every removal asks once. A removal the server could not be told about changes nothing and says why.
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, Dialog, Row, RowGroup, Sheet } from '../../ui/components';
import { readSpectate, type Followed, type OwnLink, type SpectateState } from '../../data/repos/spectate';
import { MAX_WATCHERS, refreshLinks, removeWatcher, specEnv, type SpecError } from '../../data/relay/spectateFlow';
import { leaveFollow } from '../../data/relay/spectateSync';
import { dayLabel } from '../../shared/chartMath';
import { copyAge } from '../../shared/spectate/view';

type Target = { k: 'mine'; linkId: string } | { k: 'follow'; linkId: string };
type Ask = Target | { k: 'all' };

const when = (at: number): string => {
  const age = copyAge(at, Date.now());
  return age.unit === 'now' ? t('sp.view.now') : t(`sp.view.${age.unit}`, { n: age.n });
};
const watcherName = (m: OwnLink): string => m.who ?? t(m.state === 'joined' ? 'sp.row.someone' : 'sp.row.invite');
const watcherLine = (m: OwnLink): string => (m.state === 'joined' ? t('sp.row.since', { day: dayLabel(m.since, t, 'short') }) : t('sp.row.waiting'));
const followName = (f: Followed): string => f.name ?? t('sp.view.theirs');
const followLine = (f: Followed): string => (f.seenAt ? t('sp.row.updated', { when: when(f.seenAt) }) : t('sp.view.waiting'));

export function useLinks() {
  const [, navigate] = useLocation();
  const [state, setState] = useState<SpectateState | null>(null);
  const [open, setOpen] = useState<Target | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SpecError | null>(null);

  const local = () => readSpectate().then(setState, () => undefined);
  /** What this phone knows at once, then what the server says (who joined or left). */
  const reload = () => {
    setError(null);
    void local()
      .then(() => refreshLinks(specEnv()))
      .then(local, () => setError('offline'));
  };
  useEffect(reload, []);

  const mine = state?.mine ?? [];
  const follows = state?.follows ?? [];
  const watcher = (id: string) => mine.find((m) => m.linkId === id);
  const follow = (id: string) => follows.find((f) => f.linkId === id);

  const confirm = async () => {
    const a = ask;
    setAsk(null);
    if (!a) return;
    setBusy(true);
    setError(null);
    const run = a.k === 'follow' ? leaveFollow(specEnv(), a.linkId) : removeWatcher(specEnv(), a.k === 'mine' ? a.linkId : undefined);
    const r = await run.catch(() => ({ ok: false, error: 'server' }) as const);
    if (!r.ok) setError(r.error);
    await local();
    setBusy(false);
  };
  const start = (a: Ask) => {
    setOpen(null);
    setAsk(a);
  };

  const shownWatcher = open?.k === 'mine' ? watcher(open.linkId) : undefined;
  const shownFollow = open?.k === 'follow' ? follow(open.linkId) : undefined;
  const askName = ask?.k === 'mine' ? watcher(ask.linkId) : undefined;
  const askFollow = ask?.k === 'follow' ? follow(ask.linkId) : undefined;
  const words =
    ask?.k === 'follow'
      ? { title: askFollow?.name ? t('sp.leave.ask', { name: askFollow.name }) : t('sp.leave.ask.noname'), message: t('sp.leave.body'), go: t('sp.leave') }
      : ask?.k === 'all'
        ? { title: t('sp.stopall.ask'), message: t('sp.stopall.body'), go: t('sp.stopall') }
        : { title: t('sp.remove.ask', { name: askName ? watcherName(askName) : '' }), message: t('sp.remove.body'), go: t('sp.remove') };

  return {
    full: mine.length >= MAX_WATCHERS,
    reload,
    watchingMe: mine.length > 0 && (
      <RowGroup label={t('sp.mine.h', { n: mine.length })}>
        {mine.map((m) => (
          <Row key={m.linkId} label={watcherName(m)} value={watcherLine(m)} onPress={() => setOpen({ k: 'mine', linkId: m.linkId })} />
        ))}
      </RowGroup>
    ),
    iWatch: follows.length > 0 && (
      <RowGroup label={t('sp.follows.h')}>
        {follows.map((f) => (
          <Row key={f.linkId} label={followName(f)} value={followLine(f)} onPress={() => setOpen({ k: 'follow', linkId: f.linkId })} />
        ))}
      </RowGroup>
    ),
    stopAll: (
      <>
        {error && <p class="sf-rt__err" role="alert">{t(`sp.err.${error}`)}</p>}
        {mine.length > 0 && (
          <Button variant="secondary" loading={busy} onPress={() => start({ k: 'all' })}>{t('sp.stopall')}</Button>
        )}
      </>
    ),
    overlays: (
      <>
        <Sheet open={!!shownWatcher} onClose={() => setOpen(null)} title={shownWatcher ? watcherName(shownWatcher) : ''}>
          {shownWatcher && (
            <div class="sf-rt__menu">
              <p class="sf-rt__meta">{t('sp.one.since', { day: dayLabel(shownWatcher.since, t, 'short') })}</p>
              <p class="sf-rt__meta">
                {shownWatcher.state !== 'joined' ? t('sp.one.waiting') : shownWatcher.seenAt ? t('sp.one.seen', { when: when(shownWatcher.seenAt) }) : t('sp.one.unseen')}
              </p>
              <Button variant="secondary" disabled={busy} onPress={() => start({ k: 'mine', linkId: shownWatcher.linkId })}>{t('sp.remove')}</Button>
            </div>
          )}
        </Sheet>
        <Sheet open={!!shownFollow} onClose={() => setOpen(null)} title={shownFollow ? followName(shownFollow) : ''}>
          {shownFollow && (
            <div class="sf-rt__menu">
              <p class="sf-rt__meta">{followLine(shownFollow)}</p>
              <div class="sf-cmp__two sf-cmp__actions">
                <Button onPress={() => navigate(`/compare/${shownFollow.linkId}`)}>{t('sp.compare')}</Button>
                <Button variant="secondary" disabled={busy} onPress={() => start({ k: 'follow', linkId: shownFollow.linkId })}>{t('sp.leave')}</Button>
              </div>
            </div>
          )}
        </Sheet>
        <Dialog open={!!ask} title={words.title} message={words.message} confirmLabel={words.go} cancelLabel={t('cx.cancel')} danger onConfirm={() => void confirm()} onCancel={() => setAsk(null)} />
      </>
    ),
  };
}
