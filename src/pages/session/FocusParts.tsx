import { useEffect, useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { Badge, IconButton, PhotoFrame, Pressable, Sheet } from '../../ui/components';
import { machineDetail, machineThumb } from '../../data/repos/routineEdit';
import type { SessionItem } from '../../shared/session';
import { NAME_STEPS } from '../../shared/fitText';
import { useFitText } from '../../ui/useFitText';

/** Phase 123-a (focus view, Premium): the pieces of the one-exercise workout screen. Tokens only, nothing truncates. */

/** The 56 px machine photo in the exercise's top row. Tap it to see the photo large (the existing PhotoFrame in a sheet). */
export function MachineThumb({ machine, name }: { machine: string; name: string }) {
  const [src, setSrc] = useState<string | undefined>();
  const [big, setBig] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    if (machine) void machineThumb(machine).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [machine]);
  useEffect(() => {
    if (!open || !machine) return;
    let live = true;
    void machineDetail(machine).then((u) => live && setBig(u));
    return () => {
      live = false;
    };
  }, [open, machine]);
  if (!machine) return null;
  const alt = t('lib.machine.photo', { name });
  return (
    <>
      <Pressable class="sf-fx__thumbbtn" aria-label={t('fx.photo.open', { name })} onPress={() => setOpen(true)}>
        <PhotoFrame src={src} alt={alt} class="sf-fx__thumb" />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={name}>
        <PhotoFrame src={big ?? src} alt={alt} class="sf-fx__big" />
      </Sheet>
    </>
  );
}

interface HeadProps {
  name: string;
  /** 1-based position and the count of the visible exercises. */
  n: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
  onMenu: () => void;
}

/** Exercise header row: previous, name with position, next, "..." menu. Sticks under the status area / timer bar (CSS). */
export function FocusHead({ name, n, total, onPrev, onNext, onMenu }: HeadProps) {
  // Phase 136-a: the name sits in a slot that is two lines tall for EVERY exercise; the text shrinks (down to 14 px) before it uses line 2.
  const fit = useFitText<HTMLHeadingElement>({ parts: [name], lines: 2, steps: NAME_STEPS });
  return (
    <div class="sf-fx__head" data-tour="focus-head">
      <IconButton icon="caret-left" label={t('fx.prev')} disabled={!onPrev} onPress={() => onPrev?.()} />
      <div class="sf-fx__title">
        <h2 ref={fit.ref} class="sf-fx__name" style={{ fontSize: `${fit.px}px` }}>{name}</h2>
        <span class="sf-fx__pos" aria-label={t('fx.pos.aria', { n, total })}>{t('fx.pos', { n, total })}</span>
      </div>
      <IconButton icon="caret-right" label={t('fx.next')} disabled={!onNext} onPress={() => onNext?.()} />
      <IconButton icon="dots-three-vertical" label={t('fx.menu')} onPress={onMenu} />
    </div>
  );
}

export interface JumpRow {
  idx: number;
  name: string;
  status: SessionItem['status'];
  sets: number;
  current: boolean;
}

/** The whole list as a sheet: tap a row to jump there. The order is never forced. */
export function JumpSheet({ open, onClose, rows, onPick }: { open: boolean; onClose: () => void; rows: JumpRow[]; onPick: (idx: number) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('fx.all.title')}>
      <ul class="sf-fx__jump">
        {rows.map((r) => (
          <li key={r.idx}>
            <Pressable class={`sf-fx__jumprow${r.current ? ' sf-fx__jumprow--on' : ''}`} aria-label={t('fx.jump', { name: r.name })} onPress={() => onPick(r.idx)}>
              <span class="sf-fx__jumpname">{r.name}</span>
              <span class="sf-rt__meta">{t('fs.sets.free', { done: r.sets })}</span>
              <Badge tone={r.status === 'done' ? 'ok' : 'neutral'}>{t(`fs.status.${r.status}` as StringKey)}</Badge>
            </Pressable>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
