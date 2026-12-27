// `/spectate` (Phases 199 and 205): who watches me and whom I watch, invite, scan, remove and leave. Premium only.
import { useRef, useState } from 'preact/hooks';
import { Redirect, useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, Sheet, SubPageHeader } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { goBack } from '../../app/navBack';
import { spectateAvailable } from '../../data/relay/spectateClient';
import { readInvite } from '../../data/relay/spectateFlow';
import { Scanner } from '../share/Scanner';
import { readQrPicture } from '../share/readQr';
import { InviteSheet } from './InviteSheet';
import { useLinks } from './Links';

export default function SpectatePage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const [invite, setInvite] = useState(false);
  const [scan, setScan] = useState<'menu' | 'camera' | null>(null);
  const [error, setError] = useState<'sp.scan.bad' | 'sp.err.too_new' | 'ai.paste.qr.none' | null>(null);
  const picture = useRef<HTMLInputElement>(null);
  const links = useLinks();

  if (!premium || !spectateAvailable()) return <Redirect to="/me" replace />;

  const read = (text: string) => {
    setScan(null);
    const r = readInvite(text);
    if (r.ok) navigate(`/spectate/join#${text.slice(text.indexOf('#') + 1).trim()}`);
    else setError(r.error === 'too_new' ? 'sp.err.too_new' : 'sp.scan.bad');
  };

  const onPicture = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // the same picture can be picked again
    if (!file) return;
    void readQrPicture(file)
      .catch(() => null)
      .then((code) => (code ? read(code) : setError('ai.paste.qr.none')));
  };

  const head = <SubPageHeader title={t('sp.title')} onBack={() => goBack(navigate, '/me')} />;

  if (scan === 'camera')
    return (
      <section class="sf-page-body sf-rt">
        {head}
        <Scanner messages={{ nocam: t('sp.scan.nocam'), denied: t('sp.scan.denied') }} onText={read} onClose={() => setScan(null)} />
      </section>
    );

  return (
    <section class="sf-page-body sf-rt">
      {head}
      {links.watchingMe}
      {links.full ? <p class="sf-rt__meta">{t('sp.full')}</p> : <Button onPress={() => setInvite(true)}>{t('sp.invite')}</Button>}
      {links.iWatch}
      <Button variant="secondary" onPress={() => { setError(null); setScan('menu'); }}>{t('sp.scan')}</Button>
      {error && <p class="sf-rt__err" role="alert">{t(error)}</p>}
      {links.stopAll}
      {links.overlays}
      <input ref={picture} type="file" accept="image/*" hidden onChange={onPicture} aria-label={t('ai.paste.qr.pick')} />
      <Sheet open={scan === 'menu'} onClose={() => setScan(null)} title={t('sp.scan')}>
        <div class="sf-rt__menu">
          <Button variant="secondary" onPress={() => setScan('camera')}>{t('ai.paste.qr.scan')}</Button>
          <Button variant="secondary" onPress={() => { setScan(null); picture.current?.click(); }}>{t('ai.paste.qr.pick')}</Button>
        </div>
      </Sheet>
      <InviteSheet open={invite} onClose={() => { setInvite(false); links.reload(); }} />
    </section>
  );
}
