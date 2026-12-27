// `/spectate/join#SFSPEC1…` (Phase 199, M20 mockup 4). Nothing is sent until the person taps Join. The invite does not
// carry the sharer's name or start day (contract/spectate.md 3), so neither is shown here. Premium only.
import { useEffect, useState } from 'preact/hooks';
import { Redirect, useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, Input, SubPageHeader } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { goBack } from '../../app/navBack';
import { readPref } from '../../data/repos/prefs';
import { readSpectate } from '../../data/repos/spectate';
import { spectateAvailable } from '../../data/relay/spectateClient';
import { joinInvite, MAX_FOLLOWS, readInvite, specEnv, type SpecError } from '../../data/relay/spectateFlow';

export default function JoinPage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const [invite] = useState(() => readInvite(location.hash));
  const [name, setName] = useState('');
  const [state, setState] = useState<'ready' | 'busy' | 'joined' | SpecError>('ready');

  useEffect(() => {
    readPref('account.name').then((n) => setName((typed) => typed || String(n)), () => undefined);
    readSpectate().then((s) => s.follows.length >= MAX_FOLLOWS && setState('full'), () => undefined);
  }, []);

  if (!premium || !spectateAvailable()) return <Redirect to="/me" replace />;

  const done = () => navigate('/spectate', { replace: true });
  const join = async () => {
    if (!invite.ok) return;
    setState('busy');
    const r = await joinInvite(specEnv(), invite.value, name).catch(() => ({ ok: false, error: 'server' }) as const);
    setState(r.ok ? 'joined' : r.error);
  };
  const retry = state === 'offline' || state === 'rate_limited' || state === 'server';

  return (
    <section class="sf-page-body sf-rt">
      <SubPageHeader title={t('sp.join.title')} onBack={() => goBack(navigate, '/spectate')} />
      {!invite.ok ? (
        <>
          <p class="sf-rt__err" role="alert">{t(invite.error === 'too_new' ? 'sp.err.too_new' : 'sp.scan.bad')}</p>
          <Button onPress={done}>{t('sp.join.back')}</Button>
        </>
      ) : state === 'ready' || state === 'busy' ? (
        <>
          <p>{t('sp.join.ask')}</p>
          <p class="sf-rt__meta">{t('sp.join.view')}</p>
          <Input label={t('sp.name')} {...{ value: name, maxLength: 30 }} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <Button loading={state === 'busy'} disabled={!name.trim()} onPress={() => void join()}>{t('sp.join.go')}</Button>
        </>
      ) : (
        <>
          <p class={state === 'joined' ? 'sf-ps__ok' : 'sf-rt__err'} role="status">{t(state === 'joined' ? 'sp.join.ok' : `sp.err.${state}`)}</p>
          <Button onPress={retry ? () => void join() : done}>{t(retry ? 'sp.join.retry' : state === 'joined' ? 'sp.done' : 'sp.join.back')}</Button>
        </>
      )}
    </section>
  );
}
