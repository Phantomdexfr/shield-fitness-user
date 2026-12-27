import { useEffect, useState } from 'preact/hooks';
import { Link, useLocation, useRoute, useSearch } from 'wouter-preact';
import { t } from '../../i18n';
import { useUx } from '../../ui/useUx';
import { useFeature } from '../../app/flags';
import { Badge, Button, Collapsible, Dialog, EmptyState, PrMark, SubPageHeader, showToast, Row } from '../../ui/components';
import { BodyPicker } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { loadSessionView, type SessionView } from '../../data/repos/history';
import { clearTimers } from '../../app/timers';
import { beginRepeatOf, deleteSession, putSession } from '../../data/repos/sessions';
import { SessionEditor } from './SessionEditor';
import { summaryOf, volumeText } from '../../shared/history';
import { formatIst, parseIso } from '../../shared/dates';
import { refId, type Session, type SessionItem } from '../../shared/session';
import { prToastText, recordText } from '../progress/prText';
import { AiReviewSheet } from '../aiReview/AiReviewSheet';
import { PromotionBanner } from '../badges/PromotionBanner';
import { setLine } from '../session/SetLogger';
import { dayLabel } from './dayText';
import { goBack } from '../../app/navBack';
import { listRoutines } from '../../data/repos/routines';
import { viewingId } from '../../data/local';
import { readDayLinks } from '../../data/repos/dayLinks';
import { trackerPath } from './trackerLink';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'missing' } | { status: 'ready'; view: SessionView };

/** Phase 203: the watched workout as last read. New data remounts the page; this keeps it from blanking and jumping. */
let lastLive: SessionView | undefined;

function PrBurst({ view }: { view: SessionView }) {
  const first = view.prs[0];
  const hit = first?.hits[0];
  if (!first || !hit) return null;
  const name = view.names[first.ref] ?? first.slug;
  return (
    <div class="sf-sm__burst" role="status">
      <span class="sf-sm__burst-title">{t('sm.burst.title')}</span>
      <p class="sf-sm__burst-line">{`${name}: ${recordText(hit.metric, hit.value)}`}</p>
      <p class="sf-sm__burst-was sf-rt__meta">{hit.previous == null ? t('sm.burst.first') : t('sm.burst.was', { previous: recordText(hit.metric, hit.previous) })}</p>
    </div>
  );
}

function ItemBlock({ it, name }: { it: SessionItem; name: string }) {
  const work = it.sets.filter((s) => s.tag !== 'warmup');
  const warm = it.sets.length - work.length;
  return (
    <div class="sf-sm__ex">
      <h3 class="sf-sm__ex-name">{name}</h3>
      {it.status === 'skipped' && <Badge tone="neutral">{t('sm.skipped')}</Badge>}
      <p class="sf-sm__sets">
        {it.sets.length === 0 ? t('sm.nosets') : work.map((s) => setLine(s)).join(' · ')}
        {warm > 0 && ` (+${warm} ${t('sm.warmup')})`}
      </p>
    </div>
  );
}

/**
 * One finished workout. `/session/<id>/summary` is where finishing lands (with the record burst);
 * `/history/<id>` is the same screen opened later from History (no burst, "Repeat this session").
 */
export default function SessionViewPage() {
  const [isSummary, sp] = useRoute('/session/:id/summary');
  const [, hp] = useRoute('/history/:id');
  const [isLive, lp] = useRoute('/session/:id');
  const viewing = !!viewingId();
  const id = (isSummary ? sp?.id : isLive ? lp?.id : hp?.id) ?? '';
  const kept = isLive && lastLive?.session.id === id ? lastLive : undefined;
  const [, navigate] = useLocation();
  const wantsEdit = new URLSearchParams(useSearch()).get('edit') === '1';
  const celebrate = useFeature('pr_celebration') && !viewing;
  const aiOn = useFeature('ai_review_export') && !viewing;
  const badgesOn = useFeature('muscle_badges');
  const atlasOn = useFeature('holo_atlas');
  const [aiOpen, setAiOpen] = useState(false);
  const [load, setLoad] = useState<Load>(() => (kept ? { status: 'ready', view: kept } : { status: 'loading' }));
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Session | null>(null);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [askDelete, setAskDelete] = useState(false);
  const premium = useUx('layout') === 'premium';
  const tidy = useUx('tidy') === 'premium'; // Phase 114: a direct "Change date" button; the same editor, "When" already open
  const [figureSex] = useFigureSex();
  // Phase 183 (Premium, History only): the tracker day this workout belongs to.
  const routinesOn = useFeature('routine_builder');
  const [dayPath, setDayPath] = useState<string>();
  const shown = load.status === 'ready' ? load.view.session : undefined;
  useEffect(() => {
    setDayPath(undefined);
    if (!shown || isSummary || !premium || !routinesOn) return;
    let live = true;
    Promise.all([listRoutines(), readDayLinks()]).then(([routines, links]) => live && setDayPath(trackerPath(shown, routines, links)), () => undefined);
    return () => { live = false; };
  }, [shown, isSummary, premium, routinesOn]);

  const read = () => {
    if (!kept) setLoad({ status: 'loading' });
    loadSessionView(id).then(
      (view) => {
        if (!view) return setLoad({ status: 'missing' });
        if (isLive) {
          // Watching: once they finish, this becomes the saved workout.
          if (view.session.endedAt) return navigate(`/history/${id}`, { replace: true });
          lastLive = view;
        } else if (!view.session.endedAt) return navigate(`/session/${id}`, { replace: true });
        setLoad({ status: 'ready', view });
        if (wantsEdit && !viewing) {
          setDraft(structuredClone(view.session));
          setDraftNames(view.names);
        }
      },
      () => setLoad({ status: 'error' }),
    );
  };
  useEffect(read, [id]);

  const back = () => goBack(navigate, isSummary ? '/train' : isLive ? '/' : '/history');
  const head = <SubPageHeader title={isLive ? t('sp.view.live') : isSummary ? t('sm.title') : t('page.summary.title')} onBack={back} backLabel={t('sm.back')} />;

  if (load.status === 'loading') return <section class="sf-page-body sf-rt">{head}<p class="sf-lib__note" role="status">{t('sm.loading')}</p></section>;
  if (load.status === 'missing') return <section class="sf-page-body sf-rt">{head}<EmptyState icon="warning" title={t('sm.missing')} actionLabel={t('sm.back')} onAction={back} /></section>;
  if (load.status === 'error') return <section class="sf-page-body sf-rt">{head}<EmptyState icon="warning" title={t('sm.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;

  const { view } = load;
  const s = view.session;
  const st = summaryOf(s, view.bodyKg);
  const items = [...s.items].sort((a, b) => a.order - b.order);
  const start = parseIso(s.startedAt);
  if (isLive) {
    const sets = items.reduce((n, i) => n + i.sets.length, 0);
    const stat = (label: string, value: string | number) => <div class="sf-sm__stat"><span class="sf-rt__meta">{label}</span><span class="sf-sm__val">{value}</span></div>;
    return (
      <section class="sf-page-body sf-rt">
        {head}
        <p class="sf-rt__meta">{`${s.dayName ?? t('hs.free')}${start !== null ? ` · ${dayLabel(formatIst(start).slice(0, 10))}` : ''}`}</p>
        <div class="sf-sm__stats">
          {stat(t('sp.view.started'), start !== null ? formatIst(start).slice(11) : '-')}
          {stat(t('sm.l.volume'), volumeText(st.volume))}
          {stat(t('sm.l.sets'), sets)}
          {stat(t('sm.exercises'), `${items.filter((i) => i.sets.length > 0).length}/${items.length}`)}
        </div>
        {items.map((it, i) => <ItemBlock key={`${refId(it.ref)}-${i}`} it={it} name={view.names[refId(it.ref)] ?? refId(it.ref)} />)}
      </section>
    );
  }
  const startEdit = () => {
    setDraft(structuredClone(s));
    setDraftNames(view.names);
  };
  const save = async () => {
    if (!draft || busy) return;
    setBusy(true);
    try {
      await putSession(draft);
      setDraft(null);
      showToast(t('ed.saved'));
      read();
    } catch {
      showToast(t('ed.saveFail'), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setAskDelete(false);
    try {
      await deleteSession(s.id);
      clearTimers(s.id);
      showToast(t('ed.deleted'));
      goBack(navigate, '/history');
    } catch {
      showToast(t('ed.saveFail'), { tone: 'danger' });
    }
  };
  const repeat = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = await beginRepeatOf(s.id);
      if (next) navigate(`/session/${next.id}`);
      else showToast(t('sm.repeat.fail'), { tone: 'danger' });
    } catch {
      showToast(t('sm.repeat.fail'), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section class="sf-page-body sf-rt">
      {head}
      <p class="sf-rt__meta">{`${s.dayName ?? t('hs.free')}${start !== null ? ` · ${dayLabel(formatIst(start).slice(0, 10))} ${formatIst(start).slice(11)}` : ''}`}</p>

      {isSummary && celebrate && <PrBurst view={view} />}
      {isSummary && celebrate && badgesOn && <PromotionBanner sessionId={s.id} />}

      <div class="sf-sm__stats">
        <div class="sf-sm__stat"><span class="sf-rt__meta">{t('sm.l.time')}</span><span class="sf-sm__val">{t('sm.min', { n: st.minutes })}</span></div>
        <div class="sf-sm__stat"><span class="sf-rt__meta">{t('sm.l.volume')}</span><span class="sf-sm__val">{volumeText(st.volume)}</span></div>
        <div class="sf-sm__stat"><span class="sf-rt__meta">{t('sm.l.sets')}</span><span class="sf-sm__val">{st.workingSets}</span></div>
        <div class="sf-sm__stat"><span class="sf-rt__meta">{t('sm.l.prs')}</span><span class="sf-sm__val">{view.prs.reduce((n, p) => n + p.hits.length, 0)}</span></div>
      </div>

      <Collapsible id="prs" title={t('sm.prs')} summary={String(view.prs.reduce((n, p) => n + p.hits.length, 0))}>
        {view.prs.length === 0 ? (
          <p class="sf-lib__note">{t('sm.prs.none')}</p>
        ) : (
          view.prs.map((p) => p.hits.map((h) => <p key={`${p.key}-${h.metric}`} class="sf-sm__pr"><PrMark /><strong>{view.names[p.ref] ?? p.slug}</strong><span>{prToastText(h)}</span></p>))
        )}
        <Row href="/progress/records">{t('sm.records')}</Row>
      </Collapsible>

      <Collapsible id="muscles" title={t('sm.muscles')} summary={Object.keys(view.muscles).length > 0 ? String(Object.keys(view.muscles).length) : undefined}>
        {Object.keys(view.muscles).length === 0 ? (
          <p class="sf-lib__note">{t('sm.muscles.none')}</p>
        ) : (
          <div class="sf-sm__body sf-sm__body--pair">
            <BodyPicker mode="view" size="mini" sex={figureSex} view="front" emphasis={view.muscles} />
            <BodyPicker mode="view" size="mini" sex={figureSex} view="back" emphasis={view.muscles} />
          </div>
        )}
      </Collapsible>

      {draft ? (
        <>
          <SessionEditor draft={draft} names={draftNames} onChange={(n, nm) => { setDraft(n); if (nm) setDraftNames(nm); }} />
          <div class="sf-sm__actions">
            <div class="sf-qgrid">
              <Button variant="secondary" onPress={() => setDraft(null)}>{t('ed.cancel')}</Button>
              <Button disabled={busy} onPress={() => void save()}>{t('ed.save')}</Button>
            </div>
            <Button variant="danger" onPress={() => setAskDelete(true)}>{t('ed.delete')}</Button>
          </div>
        </>
      ) : (
        <>
          <Collapsible id="exercises" title={t('sm.exercises')} summary={String(items.length)}>
            {items.map((it, i) => <ItemBlock key={`${refId(it.ref)}-${i}`} it={it} name={view.names[refId(it.ref)] ?? refId(it.ref)} />)}
          </Collapsible>
          {!viewing && <Button variant="secondary" onPress={startEdit}>{t('ed.edit')}</Button>}
          {!viewing && tidy && <Button variant="secondary" onPress={startEdit}>{t('ed.changeDate')}</Button>}
        </>
      )}
      <Dialog open={askDelete} title={t('ed.delete.title')} message={t('ed.delete.msg')} confirmLabel={t('ed.delete')} danger onConfirm={() => void remove()} onCancel={() => setAskDelete(false)} />

      {!draft && <div class="sf-sm__actions">
        {atlasOn && st.workingSets > 0 && <Button variant="secondary" onPress={() => navigate(`/atlas/recap/session/${encodeURIComponent(s.id)}`)}>{t('rp.playSession')}</Button>}
        {!viewing && <Button disabled={busy} onPress={() => void repeat()}>{t('sm.repeat')}</Button>}
        {dayPath && <Button variant="secondary" onPress={() => navigate(dayPath)}>{t('tk.from.workout')}</Button>}
        {aiOn && <Button variant="secondary" onPress={() => setAiOpen(true)}>{t('ai.btn.copy')}</Button>}
        {/* Phase 174: in History the header's back button does this; after Finish "Done" stays as the way to close. */}
        {(isSummary || !premium) && <Button variant="secondary" onPress={back}>{isSummary ? t('sm.done') : t('sm.back')}</Button>}
      </div>}
      {aiOn && <AiReviewSheet open={aiOpen} onClose={() => setAiOpen(false)} scope={{ kind: 'session', id: s.id }} />}
    </section>
  );
}
