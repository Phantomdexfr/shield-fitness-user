// "Invite someone" (Phase 199, M20 mockups 2 and 3): name and history, then the QR until someone joins or it expires.
import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { Button, Input, Select, Sheet } from '../../ui/components';
import { readSpectate } from '../../data/repos/spectate';
import { refreshLinks, specEnv, startInvite, type SpecError } from '../../data/relay/spectateFlow';
import { kickSpectate } from '../../data/relay/spectateTriggers';
import type { SharePick } from '../../shared/spectate/filter';
import { QrSvg } from '../share/qr';
import { clock, useCountdown } from '../share/useCountdown';

const PICKS: readonly SharePick[] = ['1d', '1w', '1m', '3m', '6m'];
/** 10 minutes of asking stays well inside the server's limit of 60 calls per 10 minutes. */
const ASK_MS = 15_000;

type Phase =
  | { k: 'form'; error?: SpecError }
  | { k: 'busy' }
  | { k: 'live'; linkId: string; link: string; endMs: number }
  | { k: 'joined'; who?: string }
  | { k: 'expired' };

export function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [pick, setPick] = useState<SharePick>('1m');
  const [phase, setPhase] = useState<Phase>({ k: 'form' });
  const live = phase.k === 'live' ? phase : null;
  const left = useCountdown(live ? live.endMs : null);

  useEffect(() => {
    if (!open) return;
    setPhase({ k: 'form' });
    readSpectate().then((s) => setName(s.shareName), () => undefined);
  }, [open]);

  useEffect(() => {
    if (!open || !live) return;
    let stop = false;
    const ask = async (last: boolean) => {
      const link = await refreshLinks(specEnv()).then((l) => l.find((x) => x.linkId === live.linkId), () => undefined);
      if (stop) return;
      if (link?.state === 'joined') {
        kickSpectate(); // the first upload for the new spectator
        setPhase({ k: 'joined', who: link.who });
      }
      else if (last) setPhase({ k: 'expired' });
    };
    const visible = () => document.visibilityState === 'visible' && void ask(false);
    const every = window.setInterval(visible, ASK_MS);
    const end = window.setTimeout(() => void ask(true), Math.max(0, live.endMs - Date.now()));
    document.addEventListener('visibilitychange', visible);
    return () => {
      stop = true;
      window.clearInterval(every);
      window.clearTimeout(end);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [open, live?.linkId]);

  const show = async () => {
    setPhase({ k: 'busy' });
    const r = await startInvite(specEnv(), name, pick).catch(() => ({ ok: false, error: 'server' }) as const);
    if (!r.ok) return setPhase({ k: 'form', error: r.error });
    kickSpectate(); // keeps asking who joined, also after this sheet is closed
    const link = `${location.origin}${import.meta.env.BASE_URL}spectate/join#${r.value.payload}`;
    setPhase({ k: 'live', linkId: r.value.linkId, link, endMs: r.value.expiresAtMs });
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('sp.invite')}>
      <div class="sf-rt__menu">
        {phase.k === 'form' && (
          <>
            <Input label={t('sp.name')} {...{ value: name, maxLength: 30 }} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <Select label={t('sp.history')} value={pick} options={PICKS.map((p) => ({ value: p, label: t(`sp.history.${p}`) }))} onChange={setPick} />
            <p class="sf-rt__meta">{t('sp.see')} {t('sp.never')}</p>
            {phase.error && <p class="sf-rt__err" role="alert">{t(`sp.err.${phase.error}`)}</p>}
            <Button disabled={!name.trim()} onPress={() => void show()}>{t('sp.show')}</Button>
          </>
        )}
        {phase.k === 'busy' && <p class="sf-rt__meta" role="status">{t('sp.busy')}</p>}
        {live && (
          <>
            <QrSvg text={live.link} />
            <p class="sf-ps__count" role="timer">{t('sp.expires', { time: clock(left) })}</p>
            <p class="sf-rt__meta">{t('sp.keep')}</p>
            <p class="sf-rt__meta">{t('sp.offline')}</p>
          </>
        )}
        {phase.k === 'joined' && (
          <p class="sf-ps__ok" role="status">{phase.who ? t('sp.joined', { name: phase.who }) : t('sp.joined.someone')}</p>
        )}
        {phase.k === 'expired' && (
          <>
            <p class="sf-rt__meta" role="status">{t('sp.expired')}</p>
            <Button onPress={() => void show()}>{t('sp.new')}</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
