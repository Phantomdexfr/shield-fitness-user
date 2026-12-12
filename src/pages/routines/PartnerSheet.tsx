import { useEffect, useRef, useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { Badge, Button, Sheet, createSwipe, motionAllowed, tick } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { loadPartners } from '../../data/repos/dayBuilder';
import type { Partner } from '../../shared/dayBuilder';

const SWIPE_PX = 60;
const FOLLOW_MAX = 96;

/** Superset swipe: one suggested partner at a time from the pairs data. Swipe right (or Superset with this) to pair, left (or Skip) for the next. */
export function PartnerSheet({ open, onClose, slug, name, onPick }: {
  open: boolean;
  onClose: () => void;
  slug: string;
  name: string;
  onPick: (partnerSlug: string) => void;
}) {
  const [list, setList] = useState<Partner[] | null>(null);
  const [i, setI] = useState(0);
  const [failed, setFailed] = useState(false);
  // Phase 126: the shared swipe. The card follows the finger and shows the action behind it; the action runs on RELEASE (right = pair, left = next).
  const followRef = useRef(false);
  followRef.current = useUx('layout') === 'premium' && motionAllowed(document.documentElement.getAttribute('data-motion'));
  const swipe = useRef(createSwipe({ commitPx: SWIPE_PX, leftMax: FOLLOW_MAX, rightMax: FOLLOW_MAX }, () => followRef.current));
  const wrap = useRef<HTMLDivElement>(null);
  const reset = () => {
    const w = wrap.current;
    if (!w) return;
    w.style.removeProperty('--sw-x');
    delete w.dataset.swipe;
    delete w.dataset.ready;
  };

  useEffect(() => {
    if (!open) return;
    let live = true;
    setList(null);
    setI(0);
    setFailed(false);
    loadPartners(slug).then((l) => live && setList(l), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [open, slug]);

  const cur = list?.[i];
  const next = () => setI((n) => n + 1);
  const pick = () => cur && onPick(cur.slug);
  const move = (e: PointerEvent) => {
    const f = swipe.current.move(e.clientX, e.clientY, e.timeStamp);
    const w = wrap.current;
    if (f.axis !== 'x' || !w) return;
    if (f.crossed) tick();
    if (!followRef.current) return;
    w.style.setProperty('--sw-x', `${f.offset}px`);
    w.dataset.swipe = f.offset === 0 ? '' : f.offset < 0 ? 'skip' : 'pair';
    w.dataset.ready = f.ready ? 'yes' : '';
  };
  const up = (e: PointerEvent) => {
    const r = swipe.current.end(e.clientX, e.clientY, e.timeStamp).result;
    reset();
    if (r === 'right') pick();
    else if (r === 'left') next();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('db.ss.title', { name })}>
      <div class="sf-rt__menu">
        {failed ? (
          <p class="sf-rt__err" role="alert">{t('db.error')}</p>
        ) : list === null ? (
          <p class="sf-rt__meta" role="status">{t('db.loading')}</p>
        ) : list.length === 0 ? (
          <p class="sf-rt__meta">{t('db.ss.none')}</p>
        ) : cur ? (
          <>
            <p class="sf-rt__meta">{t('db.ss.hint')}</p>
            <div
              class="sf-db__swipewrap"
              ref={wrap}
              data-label-skip={t('db.ss.skip')}
              data-label-pair={t('db.ss.add')}
              onPointerDown={(e) => swipe.current.start((e as PointerEvent).clientX, (e as PointerEvent).clientY, (e as PointerEvent).timeStamp)}
              onPointerMove={(e) => move(e as PointerEvent)}
              onPointerUp={(e) => up(e as PointerEvent)}
              onPointerCancel={() => { swipe.current.cancel(); reset(); }}
            >
            <div class="sf-db__swipe" role="group" aria-label={cur.name}>
              <span class="sf-rt__meta">{t('db.ss.count', { n: i + 1, total: list.length })}</span>
              <span class="sf-db__swipe-name">{cur.name}</span>
              <Badge tone={cur.type === 'antagonist' ? 'gold' : 'neutral'}>{t(`db.ss.${cur.type === 'antagonist' ? 'antagonist' : 'compatible'}` as StringKey)}</Badge>
              {cur.muscles.length > 0 && <span class="sf-rt__meta">{cur.muscles.join(' + ')}</span>}
            </div>
            </div>
            <Button onPress={pick}>{t('db.ss.add')}</Button>
            <Button variant="secondary" onPress={next}>{t('db.ss.skip')}</Button>
          </>
        ) : (
          <>
            <p class="sf-rt__meta" role="status">{t('db.ss.end')}</p>
            <Button variant="secondary" onPress={() => setI(0)}>{t('db.ss.again')}</Button>
          </>
        )}
        <Button variant="secondary" onPress={onClose}>{t('rb.w.done')}</Button>
      </div>
    </Sheet>
  );
}
