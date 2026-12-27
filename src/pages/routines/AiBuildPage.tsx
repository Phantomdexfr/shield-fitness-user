// `/routines/ai` (Phase 188, mockup B; "Paste plan" added in Phase 190) and `/routine/:id/ai` (Phase 192, mockup D). Premium
// only. Nothing is sent: Copy puts the text on the clipboard. The change page can add the last 7 days (194).
import { useEffect, useRef, useState } from 'preact/hooks';
import { Redirect, useLocation, useRoute } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Button, EmptyState, Row, RowGroup, Segmented, SubPageHeader, Toggle } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { goBack } from '../../app/navBack';
import { readAiMachines, saveAiCopy, saveAiMachines } from '../../data/repos/aiPlan';
import { loadRoutineCode } from '../../data/repos/aiChange';
import type { DayMap } from '../../shared/aiPlan/diff';
import { loadAiPromptData, type AiPromptData } from '../../data/repos/aiPrompt';
import { loadWeeklyReview } from '../../data/repos/aiReview';
import { AI_MODES, type AiMachines } from '../../shared/aiPlan/machines';
import { buildPrompt } from '../../shared/aiPlan/prompt';
import { copyWithFallback } from '../aiReview/copyText';
import '../../ui/styles/aiPlan.css';
import { sharePromptFile } from './sharePromptFile';

export default function AiBuildPage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const [change, params] = useRoute('/routine/:id/ai');
  const id = change ? params.id : '';
  const [routine, setRoutine] = useState<{ code: string; days: DayMap } | null | undefined>(undefined);
  const [data, setData] = useState<AiPromptData | null>(null);
  const [settings, setSettings] = useState<AiMachines | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<'ai.build.copied' | 'ai.build.selected' | 'rb.err.save' | 'ai.change.weekError' | 'ai.build.saved' | null>(null);
  const [week, setWeek] = useState(false); // off every time
  const [recent, setRecent] = useState<string | null>(null);
  const textRef = useRef<HTMLPreElement>(null);

  const load = () => {
    setFailed(false);
    Promise.all([loadAiPromptData(), readAiMachines()]).then(
      async ([d, s]) => {
        setRoutine(id ? await loadRoutineCode(id, d) : null);
        setData(d);
        setSettings(s);
      },
      () => setFailed(true),
    );
  };
  useEffect(load, [id]);
  useEffect(() => {
    setRecent(null);
    if (!week) return;
    let live = true;
    loadWeeklyReview((m) => t(`muscle.${m}` as StringKey)).then(
      (text) => live && setRecent(text),
      () => {
        if (!live) return;
        setWeek(false);
        setNote('ai.change.weekError');
      },
    );
    return () => {
      live = false;
    };
  }, [week, id]);

  if (!premium) return <Redirect to="/routines" replace />;

  const parent = id ? `/routine/${id}` : '/routines';
  const head = <SubPageHeader title={t(id ? 'ai.change.title' : 'ai.build.title')} onBack={() => goBack(navigate, parent)} backLabel={t('sm.back')} />;
  const page = 'sf-page-body sf-rt sf-ai';
  if (failed) return <section class={page}>{head}<EmptyState icon="warning" title={t('ai.build.error')} actionLabel={t('rb.error.retry')} onAction={load} /></section>;
  if (!data || !settings || routine === undefined) return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;

  if (id && !routine) return <Redirect to={parent} replace />; // no such routine, or a gym program

  const prompt = buildPrompt({ ...data, settings, ...(routine ? { routine: routine.code } : {}), ...(week && recent ? { recent } : {}) });
  const waiting = week && recent === null; // never copy without the days the switch promises
  const on = data.machineSlugs.filter((m) => !settings.off.includes(m)).length;

  const copy = () => {
    // which day each D tag stands for, so a kept day keeps its history
    if (routine) saveAiCopy(id, routine.days).catch(() => setNote('rb.err.save'));
    const select = () => {
      if (textRef.current) window.getSelection()?.selectAllChildren(textRef.current);
    };
    void copyWithFallback(prompt, { clipboard: navigator.clipboard, area: { select }, execCopy: () => document.execCommand('copy') })
      .then((r) => setNote(r === 'copied' ? 'ai.build.copied' : 'ai.build.selected'));
  };

  const share = () => {
    if (routine) saveAiCopy(id, routine.days).catch(() => setNote('rb.err.save'));
    void sharePromptFile(prompt).then((r) => setNote(r === 'saved' ? 'ai.build.saved' : null));
  };

  return (
    <section class={`${page} sf-ai--bar`}>
      {head}
      <RowGroup>
        <Row label={t('ai.machines.title')} value={t('ai.build.on', { on, all: data.machineSlugs.length })} href="/routines/ai/machines" />
        <Segmented
          label={t('ai.build.mode')}
          value={settings.mode}
          options={AI_MODES.map((m) => ({ value: m, label: t(`ai.mode.${m}`) }))}
          onChange={(mode) => {
            const next = { ...settings, mode };
            setSettings(next);
            setNote(null);
            saveAiMachines(next).catch(() => setNote('rb.err.save'));
          }}
        />
      </RowGroup>
      {id && (
        <Toggle
          label={t('ai.change.week')}
          checked={week}
          onChange={(on) => {
            setWeek(on);
            setNote(null);
          }}
        />
      )}
      <p class="sf-lib__note">{t('ai.build.privacy')}</p>
      <pre ref={textRef} class="sf-ai__prompt">{prompt}</pre>
      <div class="sf-ai__bar">
        {note && <p class="sf-lib__note" role="status">{t(note)}</p>}
        <Button variant="secondary" icon="export" loading={waiting} onPress={share}>{t('ai.build.share')}</Button>
        <div class="sf-ai__pair">
          <Button variant="secondary" onPress={() => navigate(id ? `/routine/${id}/ai/paste` : '/routines/ai/paste')}>{t('ai.paste.title')}</Button>
          <Button loading={waiting} onPress={copy}>{t('ai.build.copy')}</Button>
        </div>
      </div>
    </section>
  );
}
