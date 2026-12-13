import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { estimateMeasure, fitParts, type Measure } from '../shared/fitText';

/** Phase 136-a: thin hook over the pure `fitText` sizing. Attach `ref` to the slot element; it measures the slot width (and again on resize)
 *  and returns the font size and the text to show. Before it has a width it returns the largest step, so nothing flashes small. */
let canvas: CanvasRenderingContext2D | null | undefined;
export function realMeasure(el: HTMLElement): Measure {
  if (canvas === undefined) {
    try {
      canvas = document.createElement('canvas').getContext('2d');
    } catch {
      canvas = null;
    }
  }
  const ctx = canvas;
  if (!ctx) return estimateMeasure();
  const cs = getComputedStyle(el);
  return (text, px) => {
    ctx.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`;
    return ctx.measureText(text).width;
  };
}

export interface FitTextOpts {
  parts: readonly string[];
  sep?: string;
  lines: number;
  steps: readonly number[];
}

export function useFitText<T extends HTMLElement>({ parts, sep = ' ', lines, steps }: FitTextOpts) {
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
  const el = ref.current;
  const fit = fitParts(parts, sep, { width, lines, steps, measure: width > 0 && el ? realMeasure(el) : estimateMeasure() });
  return { ref, px: fit.px, text: fit.text, fits: fit.fits };
}
