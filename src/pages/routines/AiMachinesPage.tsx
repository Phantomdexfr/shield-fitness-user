// `/routines/ai/machines` (Phase 186, mockup C; "Use gym photos" is Phase 194). Premium only.
// Switches save as tapped, except after a photo code: then nothing is kept until "Save", and Back discards it.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Redirect, useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, EmptyState, IconButton, Input, SubPageHeader, Toggle } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { goBack } from '../../app/navBack';
import { getMachines } from '../../dataset/loader';
import { readAiMachines, saveAiMachines } from '../../data/repos/aiPlan';
import { addTyped, MAX_TYPED, removeTyped, setAllMachines, setMachine, type AiMachines } from '../../shared/aiPlan/machines';
import { applyGym } from '../../shared/aiPlan/gym';
import { AiGymSheet } from './AiGymSheet';
import '../../ui/styles/aiPlan.css';

interface Listed { slug: string; name: string }

export default function AiMachinesPage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const [list, setList] = useState<Listed[] | null>(null);
  const [value, setValue] = useState<AiMachines | null>(null);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState<'load' | 'save' | null>(null);
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<{ ignored: string[] } | null>(null);
  const saved = useRef<AiMachines | null>(null);

  const load = () => {
    setFailed(null);
    Promise.all([getMachines(), readAiMachines()]).then(
      ([m, v]) => {
        setList([...m.list].sort((a, b) => a.name.localeCompare(b.name)));
        setValue(v);
      },
      () => setFailed('load'),
    );
  };
  useEffect(load, []);

  if (!premium) return <Redirect to="/routines" replace />;

  const store = (next: AiMachines) => saveAiMachines(next).then(() => setFailed(null), () => setFailed('save'));
  const save = (next: AiMachines) => {
    setValue(next);
    if (!draft) void store(next);
  };
  const back = () => {
    if (!draft) return goBack(navigate, '/routines/ai');
    setValue(saved.current);
    setDraft(null);
    setFailed(null);
  };
  const keep = () => {
    if (!value) return;
    void saveAiMachines(value).then(
      () => {
        setFailed(null);
        setDraft(null);
      },
      () => setFailed('save'),
    );
  };
  const head = <SubPageHeader title={t('ai.machines.title')} onBack={back} backLabel={t('sm.back')} />;
  const page = 'sf-page-body sf-rt sf-ai';

  if (failed === 'load') return <section class={page}>{head}<EmptyState icon="warning" title={t('ai.machines.error')} actionLabel={t('rb.error.retry')} onAction={load} /></section>;
  if (!list || !value) return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;

  const add = () => {
    const next = addTyped(value, name, list.map((m) => m.name));
    if (next !== value) save(next);
    setName('');
  };

  return (
    <section class={draft ? `${page} sf-ai--bar` : page}>
      {head}
      <p class="sf-lib__note">{t('ai.machines.note')}</p>
      {draft && draft.ignored.length > 0 && <p class="sf-lib__note" role="status">{t('ai.gym.ignored', { list: draft.ignored.join(', ') })}</p>}
      {failed === 'save' && <p class="sf-lib__note" role="alert">{t('rb.err.save')}</p>}
      <div class="sf-ai__pair">
        <Button variant="secondary" onPress={() => save(setAllMachines(value, list.map((m) => m.slug), true))}>{t('ai.machines.allOn')}</Button>
        <Button variant="secondary" onPress={() => save(setAllMachines(value, list.map((m) => m.slug), false))}>{t('ai.machines.allOff')}</Button>
      </div>
      <div class="sf-ai__list">
        {list.map((m) => (
          <Toggle key={m.slug} label={m.name} checked={!value.off.includes(m.slug)} onChange={(on) => save(setMachine(value, m.slug, on))} />
        ))}
      </div>
      <div class="sf-ai__list">
        {value.typed.map((n) => (
          <div key={n} class="sf-ai__typed">
            <span>{n}</span>
            <IconButton icon="x" label={t('ai.machines.remove', { name: n })} onPress={() => save(removeTyped(value, n))} />
          </div>
        ))}
        <div class="sf-ai__add">
          <Input label={t('ai.machines.other')} {...{ value: name, maxLength: MAX_TYPED, autoComplete: 'off' }} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <Button variant="secondary" disabled={name.trim() === ''} onPress={add}>{t('ai.machines.add')}</Button>
        </div>
      </div>
      {draft ? (
        <div class="sf-ai__bar">
          <Button fullWidth onPress={keep}>{t('ai.gym.save')}</Button>
        </div>
      ) : (
        <Button variant="secondary" onPress={() => setSheet(true)}>{t('ai.gym.use')}</Button>
      )}
      {sheet && (
        <AiGymSheet
          machineSlugs={list.map((m) => m.slug)}
          onClose={() => setSheet(false)}
          onRead={(on, ignored) => {
            saved.current = value;
            setValue(applyGym(value, list.map((m) => m.slug), on));
            setDraft({ ignored });
            setSheet(false);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </section>
  );
}
