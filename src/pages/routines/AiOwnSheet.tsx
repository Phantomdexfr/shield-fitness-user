// An exercise the chatbot named that the app does not have (no `CX` line): the person keeps it as their own. The main muscle is
// asked, never guessed, so the body map stays right. Same rules as the manual form; nothing is written until Add / Apply.
import { useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { en } from '../../i18n/en';
import { Button, Input, Segmented, Select, Sheet } from '../../ui/components';
import { EMPTY_DRAFT, KINDS, NOTES_MAX, validateCustom, type CustomKind } from '../../shared/customExercise';
import type { PlanCustom, PlanLine } from '../../shared/aiPlan/parse';

/** `my:cable-y-raise` -> `Cable Y Raise`. */
const nameFrom = (ref: string) =>
  ref.replace(/^my:/, '').split(/[-_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ').slice(0, 60);

interface Props {
  line: PlanLine;
  muscleIds: readonly string[];
  takenNames: readonly string[];
  onSave: (custom: PlanCustom) => void;
  onClose: () => void;
}

export function AiOwnSheet({ line, muscleIds, takenNames, onSave, onClose }: Props) {
  const [name, setName] = useState(() => nameFrom(line.ref));
  const [kind, setKind] = useState<CustomKind>('strength');
  const [muscle, setMuscle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const result = validateCustom(
      {
        ...EMPTY_DRAFT,
        name,
        kind,
        muscles: muscle ? [{ id: muscle, role: 'primary', emphasis: 'high' }] : [],
        repMin: line.repMin,
        repMax: line.repMax,
        notes: line.note.slice(0, NOTES_MAX),
      },
      { takenNames, takenSlugs: [], hasMachine: () => false, hasMuscle: (id) => muscleIds.includes(id), makeSlug: () => '' },
    );
    if (!result.ok) {
      const code = result.errors.name ?? result.errors.muscles ?? result.errors.reps ?? 'save';
      const key = [`cx.err.${code}`, `validation.${code}`].find((k) => k in en) ?? 'cx.err.save';
      return setError(t(key as StringKey));
    }
    const { value } = result;
    // the id only has to be unique inside this plan: a chatbot's `CX` ids never start with "own:"
    onSave({ id: `own:${line.ref}`, name: value.name, kind: value.kind, machineSlug: null, muscles: value.muscles, repMin: value.repMin, repMax: value.repMax });
  };

  return (
    <Sheet open onClose={onClose} title={t('ai.own.title')}>
      <div class="sf-rt__menu">
        <Input label={t('cx.name')} {...{ value: name, autoComplete: 'off' }} onInput={(e) => { setName((e.currentTarget as HTMLInputElement).value); setError(null); }} />
        <Segmented label={t('cx.kind')} options={KINDS.map((v) => ({ value: v, label: t(`cx.kind.${v}` as StringKey) }))} value={kind} onChange={setKind} />
        <Select
          label={t('ai.own.muscle')}
          value={muscle}
          options={[{ value: '', label: t('ai.own.pick') }, ...muscleIds.map((id) => ({ value: id, label: t(`muscle.${id}` as StringKey) }))]}
          onChange={(v) => { setMuscle(v); setError(null); }}
        />
        {error && <p class="sf-rt__err" role="alert">{error}</p>}
        <Button onPress={save}>{t('ai.own.use')}</Button>
      </div>
    </Sheet>
  );
}
