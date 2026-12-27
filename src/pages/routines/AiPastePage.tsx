// `/routines/ai/paste` (Phase 190, mockups E and F; QR picture or camera scan 193; the week muscle map is 191) and
// `/routine/:id/ai/paste` (Phase 192: differences and "Apply changes"). Premium only.
// Nothing is saved before "Add as new" or "Apply changes". Everything pasted is shown as text.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Redirect, useLocation, useRoute } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Badge, Button, EmptyState, Field, Sheet, SubPageHeader } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { BodyPicker, isSystem } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { goBack } from '../../app/navBack';
import { addAiPlan, loadPasteData, type PasteData } from '../../data/repos/aiPaste';
import { applyAiChange, loadChangeData, previewChange, type ChangeData } from '../../data/repos/aiChange';
import type { LineChange } from '../../shared/aiPlan/diff';
import type { RoutineItem } from '../../shared/routine';
import { errorSentence, fixItText, parsePlan, type ParseResult, type PlanCustom, type PlanDay, type PlanLine } from '../../shared/aiPlan/parse';
import { canAdd, lineTarget, planMuscles, withOwn, type Choice, type Choices } from '../../shared/aiPlan/toRoutine';
import { isTimedSlug } from '../../shared/timed';
import { copyWithFallback } from '../aiReview/copyText';
import { Scanner } from '../share/Scanner';
import { AiOwnSheet } from './AiOwnSheet';
import { readQrPicture } from '../share/readQr';
import '../../ui/styles/aiPlan.css';

/** Front and back of the whole week (mockup F). No visible text: the muscle names are spoken only. */
function WeekMap({ heat }: { heat: Record<string, 1 | 3 | 5> }) {
  const [sex] = useFigureSex();
  const ids = Object.keys(heat).filter((id) => !isSystem(id)); // cardio and full body are not drawn
  if (ids.length === 0) return null;
  const said = ([[5, 'tk.map.main'], [3, 'tk.map.also'], [1, 'ai.paste.map.steady']] as const).flatMap(([level, key]) => {
    const names = ids.filter((id) => heat[id] === level).map((id) => t(`muscle.${id}` as StringKey));
    return names.length ? [t(key, { names: names.join(', ') })] : [];
  });
  return (
    <div class="sf-sm__body sf-sm__body--pair" role="img" aria-label={[t('ai.paste.map'), ...said].join(' ')} data-testid="ai-map">
      <BodyPicker mode="view" size="mini" sex={sex} view="front" heat={heat} focus="full" />
      <BodyPicker mode="view" size="mini" sex={sex} view="back" heat={heat} focus="full" />
    </div>
  );
}

export default function AiPastePage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const [changing, params] = useRoute('/routine/:id/ai/paste');
  const id = changing ? params.id : '';
  const [base, setBase] = useState<ChangeData | null | undefined>(undefined);
  const [data, setData] = useState<PasteData | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<ParseResult | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [picking, setPicking] = useState<PlanLine | null>(null);
  const [own, setOwn] = useState<Record<string, PlanCustom>>({});
  const [naming, setNaming] = useState<PlanLine | null>(null);
  const [copy, setCopy] = useState<'copied' | 'selected' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const fixRef = useRef<HTMLPreElement>(null);
  const [qr, setQr] = useState<'menu' | 'camera' | null>(null);
  const [reading, setReading] = useState(false);
  const [noQr, setNoQr] = useState(false);
  const pictureRef = useRef<HTMLInputElement>(null);

  const load = () => {
    setFailed(false);
    Promise.all([loadPasteData(), id ? loadChangeData(id) : null]).then(
      ([d, b]) => {
        setData(d);
        setBase(b);
      },
      () => setFailed(true),
    );
  };
  useEffect(load, [id]);
  useEffect(() => {
    if (copy === 'selected' && fixRef.current) window.getSelection()?.selectAllChildren(fixRef.current);
  }, [copy]);

  if (!premium) return <Redirect to="/routines" replace />;

  // unknown exercises the person kept as their own are part of the plan from here on
  const preview = result?.ok ? { ...result, plan: withOwn(result.plan, own) } : null;
  const back = () => {
    if (qr === 'camera') return setQr(null);
    if (!preview) return goBack(navigate, id ? `/routine/${id}/ai` : '/routines/ai');
    setResult(null);
    setCopy(null);
  };
  const head = <SubPageHeader title={t('ai.paste.title')} onBack={back} backLabel={t('sm.back')} />;
  const page = 'sf-page-body sf-rt sf-ai';
  if (failed) return <section class={page}>{head}<EmptyState icon="warning" title={t('ai.paste.error')} actionLabel={t('rb.error.retry')} onAction={load} /></section>;
  if (!data || base === undefined) return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;

  if (id && !base) return <Redirect to={`/routine/${id}`} replace />; // no such routine, or a gym program

  // the message names only what is still unsettled
  const open = preview ? { ...preview, plan: { ...preview.plan, days: preview.plan.days.map((d) => ({ ...d, lines: d.lines.filter((l) => !choices[l.line]) })) } } : result;
  const fix = open ? fixItText(open) : null;
  const copyFix = () => {
    if (!fix) return;
    void copyWithFallback(fix, { clipboard: navigator.clipboard, execCopy: () => false }).then(setCopy);
  };
  const fixStatus = (
    <>
      {copy === 'copied' && <p class="sf-lib__note" role="status">{t('ai.paste.copied')}</p>}
      {copy === 'selected' && (
        <>
          <p class="sf-lib__note" role="status">{t('ai.build.selected')}</p>
          <pre ref={fixRef} class="sf-ai__prompt">{fix}</pre>
        </>
      )}
    </>
  );

  const check = (code: string) => {
    setChoices({});
    setOwn({});
    setCopy(null);
    setSaveFailed(false);
    setResult(parsePlan(code, base ? { ...data.ctx, inRoutine: base.inRoutine } : data.ctx));
  };
  /** Text read from a QR goes into the box and is checked, the same as pasting it. */
  const fromQr = (code: string) => {
    setQr(null);
    setText(code);
    check(code);
  };
  const onPicture = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // the same picture can be picked again
    if (!file) return;
    setReading(true);
    setNoQr(false);
    void readQrPicture(file)
      .catch(() => null)
      .then((code) => {
        setReading(false);
        if (code) fromQr(code);
        else setNoQr(true);
      });
  };

  if (!preview && qr === 'camera') {
    return (
      <section class={page}>
        {head}
        <Scanner dense messages={{ nocam: t('ai.paste.qr.nocam'), denied: t('ai.paste.qr.denied') }} onText={fromQr} onClose={() => setQr(null)} />
      </section>
    );
  }

  if (!preview) {
    const errors = result && !result.ok ? result.errors : null;
    return (
      <section class={page}>
        {head}
        <Field id="ai-code" label={t('ai.paste.label')}>
          <textarea
            id="ai-code"
            class="sf-input sf-ai__code"
            rows={10}
            autocapitalize="off"
            autocomplete="off"
            spellcheck={false}
            value={text}
            onInput={(e) => {
              setText((e.currentTarget as HTMLTextAreaElement).value);
              setResult(null);
              setCopy(null);
              setNoQr(false);
            }}
          />
        </Field>
        <Button variant="secondary" loading={reading} onPress={() => setQr('menu')}>{t('ai.paste.qr')}</Button>
        {noQr && <p class="sf-rt__err" role="alert">{t('ai.paste.qr.none')}</p>}
        <Button
          variant={errors ? 'secondary' : 'primary'}
          disabled={text.trim() === '' || reading}
          onPress={() => check(text)}
        >
          {t('ai.paste.check')}
        </Button>
        {errors && (
          <>
            <div class="sf-ai__day" role="alert">
              <h2>{t('ai.paste.bad')}</h2>
              {errors.map((e, i) => <p key={i} class="sf-rt__err">{errorSentence(e)}</p>)}
            </div>
            <Button onPress={copyFix}>{t('ai.paste.fix')}</Button>
            {fixStatus}
          </>
        )}
        <input ref={pictureRef} type="file" accept="image/*" hidden onChange={onPicture} aria-label={t('ai.paste.qr.pick')} />
        <Sheet open={qr === 'menu'} onClose={() => setQr(null)} title={t('ai.paste.qr.title')}>
          <div class="sf-rt__menu">
            <Button variant="secondary" onPress={() => setQr('camera')}>{t('ai.paste.qr.scan')}</Button>
            <Button
              variant="secondary"
              onPress={() => {
                setQr(null);
                pictureRef.current?.click();
              }}
            >
              {t('ai.paste.qr.pick')}
            </Button>
          </div>
        </Sheet>
      </section>
    );
  }

  const { plan, notices } = preview;
  const settle = (line: number, c: Choice) => {
    setChoices((old) => ({ ...old, [line]: c }));
    setCopy(null);
    setPicking(null);
  };
  const add = () => {
    setSaving(true);
    setSaveFailed(false);
    addAiPlan(data, plan, choices).then(
      (id) => navigate(`/routine/${id}`, { replace: true }),
      () => {
        setSaving(false);
        setSaveFailed(true);
      },
    );
  };
  const change = base ? previewChange(base, data, plan, choices) : null;
  const settled = canAdd(plan, choices);
  const apply = () => {
    if (!base) return;
    setSaving(true);
    setSaveFailed(false);
    applyAiChange(base, data, plan, choices).then(
      () => navigate(`/routine/${id}`, { replace: true }),
      () => {
        setSaving(false);
        setSaveFailed(true);
      },
    );
  };
  const dayTitle = (d: PlanDay) => [d.name, d.weekdays.map((w) => t(`rb.wd.${w}` as never)).join(', ')].filter(Boolean).join(' · ');
  const tag = (c: LineChange | 'removed') => c && <Badge class="sf-ai__new">{t(`ai.change.${c}`)}</Badge>;
  const amount = (slug: string, sets: number, repMin: number, repMax: number) =>
    t(isTimedSlug(slug) ? 'ai.paste.secs' : 'ai.paste.sets', { sets, reps: repMin === repMax ? String(repMin) : `${repMin}-${repMax}` });

  /** A stored line the plan no longer has. */
  const gone = (it: RoutineItem, key: string) => {
    const own = it.ref.kind === 'custom' ? base?.catalog.own.get(it.ref.id) : undefined;
    const slug = it.ref.kind === 'lib' ? it.ref.slug : (own?.slug ?? '');
    return (
      <li key={key} class="sf-ai__line sf-ai__line--gone">
        <div class="sf-ai__head">
          <span>{own?.name ?? data.names.get(slug) ?? slug}{tag('removed')}</span>
          <span>{amount(slug, it.sets, it.repMin, it.repMax)}</span>
        </div>
      </li>
    );
  };

  const row = (l: PlanLine, changed: LineChange) => {
    const choice = choices[l.line];
    if (choice && 'drop' in choice) return null;
    const target = lineTarget(l, choices);
    const custom = target?.kind === 'custom' ? plan.customs.find((c) => c.id === target.id) : undefined;
    const slug = target && target.kind !== 'custom' ? target.slug : '';
    const name = custom?.name ?? (slug ? (data.names.get(slug) ?? slug) : l.ref);
    return (
      <li key={l.line} class="sf-ai__line">
        <div class="sf-ai__head">
          <span>
            {name}
            {custom && !changed && <Badge tone="gold" class="sf-ai__new">{t('ai.paste.new')}</Badge>}
            {tag(changed)}
          </span>
          <span>{amount(slug, l.sets, l.repMin, l.repMax)}</span>
        </div>
        {l.note && <span class="sf-rt__meta">{l.note}</span>}
        {l.flagged && !choice && <span class="sf-rt__meta">{t('ai.paste.flagged')}</span>}
        {l.problem && !choice && (
          <>
            <span class="sf-rt__err">{t(l.problem === 'not_allowed' ? 'ai.paste.notAllowed' : 'ai.paste.unknown')}</span>
            <div class="sf-ai__pair">
              {l.matches.length > 0 && <Button variant="secondary" onPress={() => setPicking(l)}>{t('ai.paste.choose')}</Button>}
              <Button variant="secondary" onPress={() => settle(l.line, { drop: true })}>{t('ai.paste.drop')}</Button>
              {l.problem === 'unknown_exercise' && <Button variant="secondary" onPress={() => setNaming(l)}>{t('ai.own.add')}</Button>}
            </div>
          </>
        )}
      </li>
    );
  };

  return (
    <section class={`${page} sf-ai--bar`}>
      {head}
      <div class="sf-ai__head">
        <span class="sf-rt__name">{plan.name}</span>
        <span>{t('ai.paste.days', { n: plan.days.length })}</span>
      </div>
      <WeekMap heat={planMuscles(plan, choices, (slug) => data.muscles.get(slug) ?? [])} />
      {notices.map((n, i) => <p key={i} class="sf-lib__note">{t(`ai.paste.note.${n.code}`, { id: n.id })}</p>)}
      {change?.weekdaysIgnored && <p class="sf-lib__note">{t('ai.change.weekdays')}</p>}
      {plan.days.map((d, i) => {
        // the diff counts only the lines that will be saved, so dropped and unsettled ones are skipped
        const diff = change?.days[i];
        let at = 0;
        return (
          <div key={d.tag} class="sf-ai__day">
            <h2>{dayTitle(d)}</h2>
            <ul class="sf-ai__lines">
              {d.lines.map((l) => row(l, lineTarget(l, choices) ? diff?.lines[at++] : undefined))}
              {diff?.removed.map((it, n) => gone(it, `gone-${n}`))}
            </ul>
            {!diff?.removed.length && d.lines.every((l) => { const c = choices[l.line]; return c && 'drop' in c; }) && <span class="sf-rt__meta">{t('rb.w.noitems')}</span>}
          </div>
        );
      })}
      {change?.removedDays.map((d) => (
        <div key={d.id} class="sf-ai__day">
          <h2>{d.name}{tag('removed')}</h2>
          <ul class="sf-ai__lines">{d.items.map((it, n) => gone(it, `gone-${n}`))}</ul>
        </div>
      ))}
      {fix && (
        <>
          <Button variant="secondary" onPress={copyFix}>{t('ai.paste.fix')}</Button>
          {fixStatus}
        </>
      )}
      <div class="sf-ai__bar">
        {saveFailed && <p class="sf-lib__note" role="alert">{t('rb.err.save')}</p>}
        {change ? (
          <>
            {settled && change.same && <p class="sf-lib__note" role="status">{t('ai.change.none')}</p>}
            <div class="sf-ai__pair">
              <Button variant="secondary" disabled={!settled || saving} onPress={add}>{t('ai.paste.add')}</Button>
              <Button loading={saving} disabled={!settled || change.same} onPress={apply}>{t('ai.change.apply')}</Button>
            </div>
          </>
        ) : (
          <Button fullWidth loading={saving} disabled={!settled} onPress={add}>{t('ai.paste.add')}</Button>
        )}
      </div>
      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={picking?.ref ?? ''}>
        {picking && (
          <div class="sf-rt__menu">
            {picking.matches.map((s) => <Button key={s} variant="secondary" onPress={() => settle(picking.line, { slug: s })}>{data.names.get(s) ?? s}</Button>)}
          </div>
        )}
      </Sheet>
      {naming && (
        <AiOwnSheet
          line={naming}
          muscleIds={data.ctx.muscleIds}
          takenNames={[...data.names.values(), ...plan.customs.map((c) => c.name)]}
          onClose={() => setNaming(null)}
          onSave={(custom) => {
            setOwn((old) => ({ ...old, [naming.ref]: custom }));
            setCopy(null);
            setNaming(null);
          }}
        />
      )}
    </section>
  );
}
