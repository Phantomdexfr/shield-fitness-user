import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useLocation, useParams, useSearch } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Button, EmptyState, SkeletonText, SubPageHeader } from '../../ui/components';
import { BodyPicker, FALLBACK, viewsOf, type View } from '../../ui/body';
import { REGIONS } from '../../ui/body/regions';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { useUx } from '../../ui/useUx';
import { useFeature } from '../../app/flags';
import { goBack } from '../../app/navBack';
import { ATLAS, FIRST_FRAME_MS, isLowPower, sceneSettings, shouldAskBeforeDownload } from '../../atlas/logic';
import { MODEL_MB_TEXT, modelUrl, readPowerEnv, readPowerEnvSync, reducedMotion, rendererEnv } from '../../atlas/env';
import { buildSequence, flatBands, replayLook, stepAt, type SeqStep } from '../../atlas/recapSequence';
import { advanceMs, clampMs, nextMs, playerMode, prevMs, reachedEnd, recapSpeed, skipMs, type FlatReason } from '../../atlas/recapControls';
import type { AtlasScene } from '../../atlas/scene';
import { loadRecapPlayer, type RecapPlayerData } from '../../data/repos/recapPlayer';
import { usePref } from '../../data/usePref';
import { readPref } from '../../data/repos/prefs';
import type { Recap, RecapScope } from '../../shared/recapPlayer';
import type { DayKey } from '../../shared/dates';
import { RecapCaption } from './RecapCaption';

const TICK_MS = 200;

type Stage = { kind: 'boot' } | { kind: 'flat'; reason: FlatReason | 'failed'; can3d: boolean } | { kind: 'ask' } | { kind: 'loading' } | { kind: 'ready' };

function scopeOf(kind: string, ref: string): RecapScope | null {
  if (kind === 'session' && ref) return { kind: 'session', id: ref };
  if ((kind === 'day' || kind === 'week') && /^\d{4}-\d{2}-\d{2}$/.test(ref)) return { kind, day: ref as DayKey };
  return null;
}

async function modelCached(): Promise<boolean> {
  try {
    const hits = await Promise.all((['body.bin', 'fit3.bin', 'meta3.json'] as const).map((f) => caches.match(modelUrl(f))));
    return hits.every(Boolean);
  } catch {
    return false;
  }
}

/** The muscles a step is about: the flat figure turns to these (earlier ones must not pull it round). */
function focusIds(recap: Recap, step: SeqStep): string[] {
  if (step.stop) return [step.stop.id];
  if (step.ids) return step.ids;
  return [...recap.stops.map((s) => s.id), ...(recap.grouped?.ids ?? [])];
}

/** A muscle's own drawn views first (quads = front, not the back slivers of its children), then its children's, then its stand-in's. */
function drawnViews(id: string): View[] {
  const own = REGIONS[id]?.views ?? viewsOf(id);
  return own.length > 0 ? own : [...new Set((FALLBACK[id] ?? []).flatMap(viewsOf))];
}

/** Phase 151: the side the flat figure turns to. One muscle: its first view. Several: the side showing most of them, front on a tie. */
function viewFor(ids: string[]): View {
  if (ids.length === 1) return drawnViews(ids[0]!)[0] ?? 'front';
  const on = (v: View) => ids.filter((id) => drawnViews(id).includes(v)).length;
  return on('back') > on('front') ? 'back' : 'front';
}

/** `/atlas/recap/:kind/:ref` (kind = session, day or week): the recap player. */
export default function RecapPlayerPage() {
  const [, navigate] = useLocation();
  const { kind = '', ref = '' } = useParams<{ kind: string; ref: string }>();
  // Phase 131: opened by the auto-start after Finish, so Close lands on that workout's summary.
  const fromFinish = kind === 'session' && new URLSearchParams(useSearch()).get('from') === 'finish';
  const on = useFeature('holo_atlas');
  // Phase 156: Premium draws the solid look, Classic keeps the hologram. Phase 158: Settings picks Smooth or Striated.
  const premium = useUx('surfaces') === 'premium';
  const [sex] = useFigureSex();
  const [data, setData] = useState<RecapPlayerData | null | 'error'>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'boot' });
  const [ms, setMs] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Phase 150: the speed comes from Settings only (read through a ref so a change never restarts the clock); `autoEnd` = the clock itself ran the replay to its end.
  const [speedPref] = usePref<string>('appearance.recapSpeed');
  const speedRef = useRef(recapSpeed(speedPref));
  speedRef.current = recapSpeed(speedPref);
  const msRef = useRef(0);
  const [autoEnd, setAutoEnd] = useState(false);
  const [view, setView] = useState<View>('front');
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<AtlasScene | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reduced = reducedMotion() || document.documentElement.dataset.motion === 'reduced';
  const seq = useMemo(() => (data && data !== 'error' ? buildSequence(data.recap) : null), [data]);
  msRef.current = ms;

  useEffect(() => {
    let live = true;
    setData(null);
    setMs(0);
    setPlaying(true);
    const scope = scopeOf(kind, decodeURIComponent(ref));
    if (!scope) setData('error');
    else loadRecapPlayer(scope).then((d) => live && setData(d)).catch(() => live && setData('error'));
    return () => { live = false; };
  }, [kind, ref]);

  const stopScene = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    sceneRef.current?.dispose();
    sceneRef.current = null;
  };

  const start3d = () => {
    stopScene();
    setStage({ kind: 'loading' });
    const ac = new AbortController();
    abortRef.current = ac;
    const fail = () => {
      if (abortRef.current !== ac) return;
      stopScene();
      setStage({ kind: 'flat', reason: 'failed', can3d: true });
    };
    const timer = window.setTimeout(fail, FIRST_FRAME_MS);
    const get = async (file: 'body.bin' | 'fit3.bin' | 'meta3.json') => {
      const r = await fetch(modelUrl(file), { signal: ac.signal });
      if (!r.ok) throw new Error(`atlas ${file} ${r.status}`);
      return r;
    };
    (async () => {
      const [mod, meta, saved] = await Promise.all([import('../../atlas/scene'), get('meta3.json').then((r) => r.json()), readPref('appearance.atlasLook')]);
      if (ac.signal.aborted || !host.current) return;
      const sc = await mod.createScene({
        host: host.current,
        look: premium ? (saved as 'smooth' | 'striated') : 'holo',
        fetchBuffer: async (file) => (await get(file)).arrayBuffer(),
        meta,
        settings: sceneSettings({ lowPower: false, reducedMotion: false, devicePixelRatio: window.devicePixelRatio }),
        units: ATLAS.map((r) => ({ muscleId: r.muscleId, meshKeys: r.meshKeys })),
        onPick: () => {},
        onContextLost: fail,
        signal: ac.signal,
      });
      if (ac.signal.aborted) return sc.dispose();
      window.clearTimeout(timer);
      sceneRef.current = sc;
      setMs(0);
      setPlaying(true);
      setStage({ kind: 'ready' });
    })().catch(() => {
      window.clearTimeout(timer);
      fail();
    });
  };

  // Choose 3D or 2D once the recap is there.
  useEffect(() => {
    if (!on || !seq || seq.steps.length === 0) return;
    let live = true;
    (async () => {
      const [cached, power] = await Promise.all([modelCached(), readPowerEnv()]);
      if (!live) return;
      const mode = playerMode({ reducedMotion: reduced, female: sex === 'female', ...rendererEnv(), lowPower: isLowPower({ ...power, saveData: false }), online: navigator.onLine !== false, modelCached: cached });
      if (mode.kind === '3d') start3d();
      else setStage({ kind: 'flat', reason: mode.reason, can3d: mode.can3d });
    })();
    return () => { live = false; stopScene(); };
  }, [on, seq, sex]);

  const running = playing && !reduced && (stage.kind === 'flat' || stage.kind === 'ready');
  useEffect(() => {
    if (!running || !seq) return;
    let last = Date.now();
    const h = window.setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      const before = msRef.current;
      const after = advanceMs(seq, before, delta, speedRef.current);
      msRef.current = after;
      setMs(after);
      if (reachedEnd(seq, before, after)) setAutoEnd(true);
    }, TICK_MS);
    return () => window.clearInterval(h);
  }, [running, seq]);
  useEffect(() => { if (seq && ms >= seq.totalMs) setPlaying(false); }, [ms, seq]);
  // Phase 150: opened by Finish and it ended on its own (not skipped, not scrubbed to the end): go on to the workout's summary page.
  useEffect(() => {
    if (autoEnd && fromFinish) navigate(`/session/${encodeURIComponent(ref)}/summary`, { replace: true });
  }, [autoEnd, fromFinish, ref]);

  // Backgrounded app: pause.
  useEffect(() => {
    const onVis = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const index = seq ? stepAt(seq, ms) : -1;
  const step = seq?.steps[index];
  // Phase 151: each new step turns the flat figure to its muscles; the person's Front / Back choice holds until the step changes.
  useEffect(() => {
    if (data && data !== 'error' && step) setView(viewFor(focusIds(data.recap, step)));
  }, [seq, index]);
  useEffect(() => {
    const sc = sceneRef.current;
    if (stage.kind !== 'ready' || !sc || !seq || !step) return;
    sc.setHeat(seq.heat); // Classic hologram: shade by load
    sc.setReplay(replayLook(seq.steps, index, Object.keys(seq.heat), (s) => s.units)); // solid look: now / earlier
    if (step.units.length > 0) sc.focusUnits(step.units);
    else sc.overview();
  }, [stage.kind, seq, index]);

  const close = () => (fromFinish ? navigate(`/session/${encodeURIComponent(ref)}/summary`, { replace: true }) : goBack(navigate, '/atlas'));
  const head = <SubPageHeader title={t(`rp.title.${kind === 'week' ? 'week' : kind === 'day' ? 'day' : 'session'}` as StringKey)} onBack={close} backLabel={t('atlas.back')} />;
  if (!on) return <div class="sf-atlas">{head}<EmptyState icon="info" title={t('atlas.off.title')} hint={t('atlas.off.hint')} /></div>;
  if (data === null) return <div class="sf-atlas">{head}<SkeletonText lines={4} /></div>;
  if (data === 'error' || !seq || !step) {
    const status = data !== 'error' && data.recap.status === 'not_finished' ? 'notFinished' : 'empty';
    return <div class="sf-atlas">{head}<EmptyState icon="info" title={t(`rp.${status}` as StringKey)} hint={t(`rp.${status}.hint` as StringKey)} /></div>;
  }

  const stageOn = stage.kind === 'loading' || stage.kind === 'ready';
  const ended = ms >= seq.totalMs;
  const jump = (to: number) => setMs(clampMs(seq, to));
  const playPause = () => {
    if (ended) { setMs(0); setAutoEnd(false); setPlaying(true); }
    else setPlaying(!playing);
  };
  const ask3d = () => (shouldAskBeforeDownload(readPowerEnvSync()) ? setStage({ kind: 'ask' }) : start3d());

  return (
    <div class={premium ? 'sf-atlas sf-rp sf-rp--marks' : 'sf-atlas sf-rp'}>
      {head}
      <div class={stageOn ? 'sf-atlas__stage sf-rp__stage' : 'sf-atlas__stage sf-atlas__stage--off'} aria-label={t('atlas.stage')}>
        <div ref={host} class="sf-atlas__host" />
        {stage.kind === 'loading' && <div class="sf-atlas__loading" role="status"><SkeletonText lines={3} /><p class="sf-atlas__note">{t('atlas.loading')}</p></div>}
      </div>

      {stage.kind === 'flat' && (
        <div class="sf-atlas__fb">
          <p class="sf-atlas__note" role="status">{t(`rp.flat.${stage.reason}` as StringKey)}</p>
          <BodyPicker mode="heat" sex={sex} view={view} onViewChange={setView} heat={flatBands(data.recap, seq.steps, index, premium)} size="compact" slim />
          {stage.can3d && <Button variant="secondary" onPress={ask3d}>{t('rp.load3d', { mb: MODEL_MB_TEXT })}</Button>}
        </div>
      )}
      {stage.kind === 'ask' && (
        <div class="sf-atlas__ask">
          <h2 class="sf-atlas__h">{t('atlas.ask.title')}</h2>
          <p class="sf-atlas__note">{t('atlas.ask.hint')}</p>
          <div class="sf-atlas__row">
            <Button onPress={start3d}>{t('atlas.ask.go')}</Button>
            <Button variant="secondary" onPress={() => setStage({ kind: 'flat', reason: 'not-downloaded', can3d: true })}>{t('atlas.cancel')}</Button>
          </div>
        </div>
      )}

      {premium && (stageOn || stage.kind === 'flat') && (
        <ul class="sf-rp__legend">
          {(['now', 'earlier', 'off'] as const).map((k) => (
            <li key={k}><span class={`sf-rp__sw sf-rp__sw--${k}`} aria-hidden="true" />{t(`rp.legend.${k}` as StringKey)}</li>
          ))}
        </ul>
      )}

      <div class="sf-rp__caption" aria-live="polite">
        <RecapCaption step={step} recap={data.recap} names={data.muscleNames} marks={premium} />
      </div>

      <p class="sf-atlas__note">{t('rp.step', { n: index + 1, total: seq.steps.length })}</p>
      {!reduced && <input class="sf-rp__scrub" type="range" min={0} max={seq.totalMs} step={TICK_MS} value={ms} aria-label={t('rp.scrub')} onInput={(e) => jump(Number((e.currentTarget as HTMLInputElement).value))} />}
      <div class="sf-rp__controls">
        <Button variant="secondary" onPress={() => jump(prevMs(seq, ms))}>{t('rp.prev')}</Button>
        {!reduced && <Button onPress={playPause}>{t(ended ? 'rp.replay' : playing ? 'rp.pause' : 'rp.play')}</Button>}
        <Button variant="secondary" onPress={() => jump(nextMs(seq, ms))}>{t('rp.nextStep')}</Button>
        <Button variant="secondary" onPress={() => { jump(skipMs(seq)); setPlaying(false); }}>{t('rp.skip')}</Button>
        <Button variant="secondary" onPress={close}>{t('rp.close')}</Button>
      </div>
    </div>
  );
}
