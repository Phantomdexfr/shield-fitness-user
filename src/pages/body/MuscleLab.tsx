import { MuscleOfWeekCard } from '../recap/MuscleOfWeekCard';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ref } from 'preact';
import { Link } from 'wouter-preact';
import type { LabData } from '../../data/repos/lab';
import { t } from '../../i18n';
import { useFeature } from '../../app/flags';
import { useLocation } from 'wouter-preact';
import { Button, Chip, Collapsible, EmptyState, Segmented, Row, RowGroup, Sheet } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { loadBodyLayout, type BodyLayout } from '../../data/repos/uiSections';
import { BodyPicker, MuscleChips, viewsOf, type Sex, type View } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { countByMuscle } from './labData';
import { LabPanel, LoadGate, muscleName, useLabData } from './LabPanel';
import { WorkedPanel } from './WorkedPanel';

type Mode = 'find' | 'worked';
const SHAPE = ['male', 'female'] as const;

/** `/body`: the Muscle Lab explorer. [A] The selected muscle's list opens inline under the figure (not in a sheet). */
export default function MuscleLab() {
  const on = useFeature('muscle_lab');
  const recoveryOn = useFeature('recovery_clock');
  const marksOn = useFeature('injury_marks');
  const atlasOn = useFeature('holo_atlas');
  const { state, reload } = useLabData();
  const [, navigate] = useLocation();
  const tidy = useUx('tidy') === 'premium';
  const [mode, setMode] = useState<Mode>('find');
  const [sex, setSex] = useFigureSex();
  const [view, setView] = useState<View>('front');
  const [sel, setSel] = useState<string | undefined>();
  const panelRef = useRef<HTMLDivElement>(null);
  const [filters, setFilters] = useState(false); // Phase 125: Premium Body keeps ONE control row; the rest lives in this sheet
  // Phase 106: Premium layout = figure first (the muscle opens in a half-height sheet); List first = the page as it was (inline panel).
  const premium = useUx('layout') === 'premium';
  const [layout, setLayout] = useState<BodyLayout>('figure');
  useEffect(() => {
    void loadBodyLayout().then(setLayout);
  }, []);
  const figureFirst = premium && layout === 'figure';

  const pick = (id: string | undefined) => {
    setSel(id);
    if (id) {
      const v = viewsOf(id);
      if (v.length > 0 && !v.includes(view)) setView(v[0] as View);
    }
  };
  useEffect(() => {
    if (sel && !figureFirst) panelRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [sel, figureFirst]);

  // Phase 114 (ux.tidy): the same four links as ONE sideways-scrolling chip row right under the mode switch, so they are never buried below the figure.
  const linkChips = [
    recoveryOn && { href: '/body/recovery', label: t('rc.recovery.link') },
    marksOn && { href: '/body/marks', label: t('rc.marks.link') },
    atlasOn && { href: '/atlas', label: t('atlas.link') },
    atlasOn && { href: '/anatomy', label: t('atlas.anatomyLink') },
  ].filter((x): x is { href: string; label: string } => !!x);
  const links = tidy ? null : recoveryOn || marksOn || atlasOn ? (
      figureFirst ? (
        <RowGroup>
          {recoveryOn && <Row href="/body/recovery">{t('rc.recovery.link')}</Row>}
          {marksOn && <Row href="/body/marks">{t('rc.marks.link')}</Row>}
          {atlasOn && <Row href="/atlas">{t('atlas.link')}</Row>}
          {atlasOn && <Row href="/anatomy">{t('atlas.anatomyLink')}</Row>}
        </RowGroup>
      ) : (
        <div class="sf-lab__actions">
          {recoveryOn && <Row href="/body/recovery">{t('rc.recovery.link')}</Row>}
          {marksOn && <Row href="/body/marks">{t('rc.marks.link')}</Row>}
          {atlasOn && <Row href="/atlas">{t('atlas.link')}</Row>}
          {atlasOn && <Row href="/anatomy">{t('atlas.anatomyLink')}</Row>}
        </div>
      )
    ) : null;
  if (!on) return <EmptyState icon="info" title={t('lab.off.title')} hint={t('lab.off.hint')} />;
  return (
    <section class="sf-page-body sf-lab">
      <h1 class="sf-page-title" data-tour="body-title">{t('page.body.title')}</h1>
      {!figureFirst && <MuscleOfWeekCard />}
      {!figureFirst && links}
      {/* Phase 125 (Premium Body): ONE control row (what to show + Filters). Switch figure and the tool links move into the Filters sheet, so no chip row can be cut off. */}
      <div class={figureFirst ? 'sf-lab__ctl' : undefined}>
        <Segmented<Mode>
          label={t('lab.mode.label')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'find', label: t('lab.mode.find') },
            { value: 'worked', label: t('lab.mode.worked') },
          ]}
        />
        {figureFirst && (
          <Button variant="secondary" onPress={() => setFilters(true)}>{t('lib.filters')}</Button>
        )}
      </div>
      {tidy && !figureFirst && linkChips.length > 0 && (
        <div class="sf-rt__chips" role="group" aria-label={t('lab.links.label')}>
          {linkChips.map((c) => (
            <Chip key={c.href} onPress={() => navigate(c.href)}>{c.label}</Chip>
          ))}
        </div>
      )}
      <LoadGate state={state} reload={reload}>
        {(data) =>
          mode === 'worked' ? (
            <WorkedPanel data={data} sex={sex} view={view} onSex={setSex} onView={setView} />
          ) : (
            <Explorer figureFirst={figureFirst} data={data} sex={sex} view={view} sel={sel} onSex={setSex} onView={setView} onPick={pick} panelRef={panelRef} />
          )
        }
      </LoadGate>
      {figureFirst && <MuscleOfWeekCard />}
      {figureFirst && (
        <Sheet open={filters} onClose={() => setFilters(false)} title={t('lab.filters.title')}>
          <div class="sf-lab__filters">
            <Button variant="secondary" onPress={() => setSex(sex === 'male' ? 'female' : 'male')}>{t('body.switch')}</Button>
            {linkChips.length > 0 && (
              <RowGroup>
                {linkChips.map((c) => (
                  <Row key={c.href} href={c.href}>{c.label}</Row>
                ))}
              </RowGroup>
            )}
            <Button onPress={() => setFilters(false)}>{t('lib.filters.done')}</Button>
          </div>
        </Sheet>
      )}
    </section>
  );
}


function Explorer({ figureFirst, data, sex, view, sel, onSex, onView, onPick, panelRef }: { figureFirst: boolean; data: LabData; sex: Sex; view: View; sel?: string; onSex: (s: Sex) => void; onView: (v: View) => void; onPick: (id: string | undefined) => void; panelRef: Ref<HTMLDivElement> }) {
  const [, navigate] = useLocation();
  const counts = useMemo(() => countByMuscle(data.candidates, data.tax.ids, data.tax), [data]);
  const tidy = useUx('tidy') === 'premium'; // Phase 114: the muscle and group list folds away so Recovery, 3D body and the rest are reachable without scrolling
  const [panel, setPanel] = useState(false); // Phase 125: in Premium the tapped muscle shows ONE summary line; the list sheet opens on request
  const choose = (id: string | undefined) => {
    setPanel(false);
    onPick(id);
  };
  const choosePanel = (id: string | undefined) => onPick(id); // picking another muscle inside the open list keeps the list open
  const chips = <MuscleChips mode="pick-one" value={sel ? [sel] : []} onChange={(ids) => choose(ids[0])} counts={counts} />;
  return (
    <>
      {!figureFirst && <p class="sf-lab__note">{t('lab.hint')}</p>}
      <div class={figureFirst ? 'sf-lab__hero' : undefined}>
      <BodyPicker mode="pick-one" sex={sex} view={view} onSexChange={onSex} onViewChange={onView} value={sel ? [sel] : []} onChange={(ids) => choose(ids[0])} slim={figureFirst} />
      </div>
      {figureFirst && (
        <div class="sf-lab__sum" role="status" aria-live="polite">
          {sel ? (
            <>
              <p class="sf-lab__sumline">
                <strong>{muscleName(sel)}</strong>
                {` · ${(counts[sel] ?? 0) === 1 ? t('lab.sum.one') : t('lab.sum.count', { n: counts[sel] ?? 0 })}`}
              </p>
              <div class="sf-lab__sumbtns">
                <Button variant="secondary" onPress={() => setPanel(true)}>{t('lab.sum.exercises')}</Button>
                <Button variant="secondary" onPress={() => navigate(`/muscle/${sel}`)}>{t('lab.sum.open')}</Button>
              </div>
            </>
          ) : (
            <p class="sf-lab__sumline">{t('lab.hint')}</p>
          )}
        </div>
      )}
      {tidy ? (
        <Collapsible id="lab-muscles" title={t('lab.muscles.title')} summary={sel ? muscleName(sel) : undefined}>
          {chips}
        </Collapsible>
      ) : (
        chips
      )}
      {figureFirst ? (
        <Sheet open={!!sel && panel} onClose={() => setPanel(false)} title={sel ? muscleName(sel) : ''} detent="medium">
          {sel && (
            <div ref={panelRef} class="sf-lab__anchor">
              <LabPanel data={data} muscle={sel} view={view} onPickMuscle={choosePanel} onShowView={onView} />
              <Row href={`/muscle/${sel}`}>
                {t('lab.open')}: {muscleName(sel)}
              </Row>
            </div>
          )}
        </Sheet>
      ) : (
        <div ref={panelRef} class="sf-lab__anchor">
          {sel && (
            <>
              <LabPanel data={data} muscle={sel} view={view} onPickMuscle={onPick} onShowView={onView} />
              <Row href={`/muscle/${sel}`}>
                {t('lab.open')}: {muscleName(sel)}
              </Row>
            </>
          )}
        </div>
      )}
    </>
  );
}
