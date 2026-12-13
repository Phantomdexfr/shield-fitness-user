import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { countUpValue, deltaInfo, fmtNum, summaryFor2 } from '../../shared/chartMath';
import { compactIndian, fitLabel, fitNumber, NUM_STEPS, NUM_STEPS_LARGE } from '../../shared/statFit';
import { useFx } from '../components/Feedback';
import { realMeasure } from '../useFitText';
import { useUx } from '../useUx';
import { Sparkline } from './Sparkline';

export interface StatTileProps {
  label: string;
  value: number | string;
  unit?: string;
  format?: (n: number) => string;
  delta?: { value: number; goodWhen: 'up' | 'down' | 'any'; /** shown after the number, default `%` */ unit?: string; /** for example "vs last week" */ label?: string };
  spark?: number[];
  countUp?: boolean;
  large?: boolean;
  /** A link target; the tile never expands. */
  href?: string;
  /** Phase 145-a: a shorter label for a narrow tile; used only when the label does not fit on one line (Premium). */
  shortLabel?: string;
}

const COUNT_MS = 600;

/** Counts a number up once per view (final frame = exact `format(value)`); a text value is shown as it is. Phase 104: a later change of the
 *  number (a refresh, a re-read) is shown at once and never counts again; Premium also obeys the in-app Motion setting. */
function useCountUp(value: number | string, on: boolean, label: string): number | null {
  const target = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const play = useFx(`count:${label}`, on && target !== null && typeof requestAnimationFrame === 'function', target === null);
  const done = useRef(false);
  const [shown, setShown] = useState<number | null>(target === null ? null : play ? 0 : target);
  useEffect(() => {
    if (target === null) {
      setShown(null);
      return;
    }
    if (!play || done.current) {
      setShown(target);
      return;
    }
    done.current = true;
    let raf = 0;
    let start = 0;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / COUNT_MS);
      setShown(countUpValue(target, p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, play]);
  return shown;
}

/** Width of an element's content box, kept current on resize (0 until measured). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => setWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

export function StatTile({ label, value, unit, format, delta, spark, countUp = true, large, href, shortLabel }: StatTileProps) {
  const premium = useUx('layout') === 'premium';
  const labelSlot = useWidth<HTMLSpanElement>();
  const rowSlot = useWidth<HTMLSpanElement>();
  const fmt = format ?? fmtNum;
  const shown = useCountUp(value, countUp, label);
  const isNum = typeof value === 'number';
  const finalText = isNum ? (Number.isFinite(value) ? fmt(value) : '–') : String(value);
  const text = isNum ? (shown === null ? '–' : fmt(shown)) : finalText;
  const showUnit = Boolean(unit && isNum && Number.isFinite(value));
  // Premium: label and number each on ONE line, sized to the slot (docs/MILESTONE_15_PLAN.md 3.4); Classic keeps its plain CSS.
  let labelText = label;
  let labelPx: number | undefined;
  let numText = text;
  let numPx: number | undefined;
  let compact = false;
  if (premium && labelSlot.width > 0 && rowSlot.width > 0 && labelSlot.ref.current && rowSlot.ref.current) {
    const lf = fitLabel(label, shortLabel, { width: labelSlot.width, measure: realMeasure(labelSlot.ref.current) });
    labelText = lf.text;
    labelPx = lf.px;
    // measure with the number's own font (the display face), not the row's
    const numEl = (rowSlot.ref.current.querySelector('.sf-ch-stat-num') as HTMLElement | null) ?? rowSlot.ref.current;
    const rowMeasure = realMeasure(numEl);
    const unitPx = showUnit && unit ? rowMeasure(` ${unit}`, 14) : 0;
    const nf = fitNumber(finalText, isNum && Number.isFinite(value) ? compactIndian(value) : '', {
      width: rowSlot.width,
      steps: large ? NUM_STEPS_LARGE : NUM_STEPS,
      measure: rowMeasure,
      extraPx: unitPx,
    });
    numPx = nf.px;
    compact = nf.compact;
    if (compact) numText = nf.text;
  }
  const d = delta ? deltaInfo(delta.value, delta.goodWhen) : null;
  const dUnit = delta?.unit ?? '%';
  const deltaText = d && delta ? `${delta.value > 0 ? '+' : delta.value < 0 ? '-' : ''}${fmtNum(Math.abs(delta.value))}${dUnit === '%' ? ' %' : ` ${dUnit}`}${delta.label ? ` ${delta.label}` : ''}` : undefined;
  const summary = summaryFor2({ kind: 'stat', label, value: finalText, unit: isNum && Number.isFinite(value) ? unit : undefined, deltaText }, fmt, t);
  const body = (
    <>
      <span class="sf-ch-stat-label" ref={labelSlot.ref} {...(labelPx ? { style: { fontSize: `${labelPx}px` } } : {})}>
        {labelText}
      </span>
      <span class={`sf-ch-stat-row${large ? ' sf-ch-stat-large' : ''}`} ref={rowSlot.ref} aria-hidden="true">
        <span class="sf-ch-stat-num" {...(numPx ? { style: { fontSize: `${numPx}px` } } : {})} {...(compact ? { 'data-compact': '1' } : {})}>
          {numText}
        </span>
        {showUnit && <span class="sf-ch-stat-unit">{unit}</span>}
      </span>
      {d && deltaText && (
        <span class={`sf-ch-stat-delta${d.good ? ' sf-ch-stat-good' : ''}`} aria-hidden="true">
          <i class={`sf-ch-arrow sf-ch-arrow-${d.dir}`} />
          {deltaText}
        </span>
      )}
      {spark && spark.length > 0 && <Sparkline values={spark} height={28} />}
      <span class="sf-sr-only">{summary}</span>
    </>
  );
  return href ? (
    <a class="sf-ch-stat sf-ch-stat-link" href={href}>
      {body}
    </a>
  ) : (
    <div class="sf-ch-stat" role="group">
      {body}
    </div>
  );
}
