// The Deload / Cut tag with its one-tap Stop (Phase 164, mockup P2): Today, the routine page and the session header.
import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { Badge, Button } from '../../ui/components';
import { istDayKey } from '../../shared/dates';
import { phaseOn, stopPhase, type PhaseKind, type WeekStart } from '../../shared/schedule';
import { loadPhase, savePhase, type PhaseData } from '../../data/repos/phase';
import { getRoutine } from '../../data/repos/routines';
import { readSettings } from '../../data/repos/schedule';
import { useFeature } from '../../app/flags';
import { viewingId } from '../../data/local';

const UNDO_MS = 6000;

export const phaseName = (kind: PhaseKind, week: number): string => (kind === 'deload' ? t('ph.deload') : t('ph.cut.week', { n: week }));

interface Props {
  routineId: string;
  /** Changes whenever the screen's copy of the routine changes, so the tag re-reads. */
  version?: unknown;
  /** The session header: show what the workout started under, not what applies now. */
  session?: { kind: PhaseKind; runId: string | null; week: number };
  /** An ended workout has nothing to stop. */
  readOnly?: boolean;
  /** The routine was written: the screen must re-read it. */
  onChanged?: () => void;
}

export function PhaseTag({ routineId, version, session, readOnly, onChanged }: Props) {
  const on = useFeature('rest_scheduler');
  const [data, setData] = useState<{ phase: PhaseData; ws: WeekStart } | null>(null);
  const [undo, setUndo] = useState<{ before: PhaseData; kind: PhaseKind } | null>(null);
  const [tick, setTick] = useState(0);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let live = true;
    void Promise.all([getRoutine(routineId), readSettings()]).then(async ([r, s]) => {
      const phase = r ? await loadPhase(r) : null;
      if (live) setData(phase ? { phase, ws: s.weekStart } : null);
    }, () => undefined);
    return () => { live = false; };
  }, [routineId, version, tick]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  if (!on) return null;
  const today = istDayKey(Date.now());
  const now = data ? phaseOn(data.phase, data.phase, today, data.ws) : null;
  const shown = session ?? now;
  const canStop = !readOnly && !viewingId() && now !== null && (!session || (now.kind === session.kind && now.runId === session.runId));

  const write = (next: PhaseData) =>
    savePhase(routineId, next).then(() => {
      setErr(false);
      setTick((n) => n + 1);
      onChanged?.();
    }, () => setErr(true));

  const stop = async () => {
    if (!data || !now) return;
    await write(stopPhase(data.phase, today, data.ws));
    setUndo({ before: data.phase, kind: now.kind });
  };

  if (!shown && !undo) return null;
  return (
    <div class="sf-rt__block">
      {shown && (
        <div class="sf-rt__row">
          <Badge tone="gold">{phaseName(shown.kind, shown.week)}</Badge>
          {canStop && <Button variant="secondary" aria-label={t('ph.stop.kind', { kind: t(`ph.${now!.kind}`) })} onPress={() => void stop()}>{t('ph.stop')}</Button>}
        </div>
      )}
      {undo && (
        <div class="sf-rt__undo sf-ph__undo" role="status">
          <span class="sf-rt__undo-text">{t(session ? 'ph.stopped.next' : 'ph.stopped', { kind: t(`ph.${undo.kind}`) })}</span>
          <Button variant="secondary" onPress={() => { const u = undo; setUndo(null); void write(u.before); }}>{t('rb.undo')}</Button>
        </div>
      )}
      {err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>}
    </div>
  );
}
