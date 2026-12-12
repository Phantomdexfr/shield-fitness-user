// Phase 128-a: badge art (PROPOSED, not wired into any page until the owner approves the art sheet).
// Pure: returns inline SVG markup. Colour comes only from CSS tokens (currentColor = the tier token,
// plus var(--bg-*) / var(--gold-*) for ink and shine). No hex here. Readable at 24 px: every emblem has a
// bold outer silhouette first and detail second. The tier NAME is always written by the caller, never colour alone.

export type BadgeFamily = 'strength' | 'experience';
export type BadgeState = 'unranked' | 'trained' | 'tier';

/** Tier 0..8 = Wood, Beginner, Bronze, Silver, Gold, Platinum, Diamond, Master, Olympian. */
export const TIER_COUNT = 9;

const INK = 'var(--bg-base, currentColor)';
const SHINE = 'var(--gold-300, currentColor)';

// ---------- Strength: shields (viewBox 0 0 48 56) ----------
// Silhouette grows: plain flat shield -> rimmed -> winged -> crested -> faceted -> crowned -> laurelled.
const BODY = 'M24 4 L42 10 V28 C42 40 34 49 24 53 C14 49 6 40 6 28 V10 Z';
const BODY_IN = 'M24 9 L37 13.5 V28 C37 37 31 44 24 47.5 C17 44 11 37 11 28 V13.5 Z';

function chevron(y: number, o = 1): string {
  return `<path d="M14 ${y} L24 ${y + 7} L34 ${y} V${y + 4} L24 ${y + 11} L14 ${y + 4} Z" fill="${INK}" opacity="${o}"/>`;
}
const STAR = (cx: number, cy: number, r: number) => {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (-90 + i * 36) * (Math.PI / 180);
    const rr = i % 2 === 0 ? r : r * 0.45;
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${p.join(' L')} Z`;
};
const WING_L = 'M6 16 L0 12 L2 24 L6 26 Z M6 28 L1 28 L4 36 L8 36 Z';
const WING_R = 'M42 16 L48 12 L46 24 L42 26 Z M42 28 L47 28 L44 36 L40 36 Z';
const LAUREL_L = 'M5 44 C-1 36 0 24 6 16 M3 36 l4 -1 M2 30 l4 -2 M3 24 l4 -3 M6 40 l4 -1';
const LAUREL_R = 'M43 44 C49 36 48 24 42 16 M45 36 l-4 -1 M46 30 l-4 -2 M45 24 l-4 -3 M42 40 l-4 -1';

function shield(tier: number): string {
  const parts: string[] = [];
  if (tier >= 8) parts.push(`<path d="${LAUREL_L} ${LAUREL_R}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`);
  if (tier >= 4 && tier < 8) parts.push(`<path d="${WING_L} ${WING_R}" fill="currentColor" opacity="0.75"/>`);
  if (tier >= 7) parts.push(`<path d="M12 11 L15 1 L20 8 L24 0 L28 8 L33 1 L36 11 Z" fill="currentColor"/><path d="M13 9 H35" stroke="${INK}" stroke-width="1.2"/>`);
  else if (tier === 5) parts.push(`<path d="M17 8 L24 0 L31 8 Z" fill="currentColor"/>`);
  // body
  parts.push(`<path d="${BODY}" fill="currentColor"/>`);
  if (tier === 0) {
    // Wood: plain, three plank lines
    parts.push(`<path d="M17 12 V48 M24 9 V52 M31 12 V48" stroke="${INK}" stroke-width="1.4" opacity="0.45" fill="none"/>`);
  } else {
    parts.push(`<path d="${BODY_IN}" fill="${INK}" opacity="0.28"/>`);
  }
  if (tier >= 2) parts.push(`<path d="${BODY_IN}" fill="none" stroke="${INK}" stroke-width="1.2" opacity="0.7"/>`);
  if (tier >= 3) parts.push(`<path d="M24 13 V46" stroke="${INK}" stroke-width="1.2" opacity="0.35"/>`);
  if (tier === 1) parts.push(chevron(22));
  if (tier === 2) parts.push(chevron(22), `<circle cx="12" cy="14" r="1.6" fill="${INK}"/><circle cx="36" cy="14" r="1.6" fill="${INK}"/>`);
  if (tier === 3) parts.push(chevron(17), chevron(27));
  if (tier === 4) parts.push(`<path d="${STAR(24, 29, 11)}" fill="${INK}"/>`);
  if (tier === 5) parts.push(`<path d="M24 17 L33 28 L24 42 L15 28 Z" fill="${INK}"/><path d="M24 22 L29 28 L24 36 L19 28 Z" fill="currentColor"/>`);
  if (tier === 6) {
    // Diamond: faceted gem (light blue token, never violet)
    parts.push(`<path d="M14 22 L19 15 H29 L34 22 L24 42 Z" fill="${INK}"/>`);
    parts.push(`<path d="M14 22 H34 M19 15 L21 22 L24 42 L27 22 L29 15 M21 22 L24 15 L27 22" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linejoin="round"/>`);
  }
  if (tier === 7) parts.push(`<path d="${STAR(24, 30, 12)}" fill="${INK}"/><circle cx="24" cy="30" r="3.2" fill="currentColor"/>`);
  if (tier === 8) {
    parts.push(`<path d="${STAR(24, 30, 13)}" fill="${INK}"/><path d="M24 22 C27 26 27 30 24 35 C21 30 21 26 24 22 Z" fill="${SHINE}"/>`);
    parts.push(`<path d="M10 14 L24 9 L38 14" fill="none" stroke="${SHINE}" stroke-width="1.2" opacity="0.8"/>`);
  }
  return parts.join('');
}

// ---------- Experience: medallions (viewBox 0 0 48 56) ----------
// Round, hung from a ribbon. Detail grows: plain disc -> ring -> notched -> beaded -> star -> scalloped -> gem -> rays -> laurel + crown.
function medallion(tier: number): string {
  const parts: string[] = [];
  const cx = 24, cy = 30, R = 19;
  const ribbon = tier >= 4
    ? `<path d="M15 2 H33 L29 17 L24 22 L19 17 Z" fill="currentColor" opacity="0.8"/><path d="M24 2 V19" stroke="${INK}" stroke-width="1.2" opacity="0.5"/>`
    : `<path d="M20 2 H28 L26 13 H22 Z" fill="currentColor" opacity="0.8"/>`;
  parts.push(ribbon);
  if (tier >= 7) {
    const rays: string[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i * 22.5) * (Math.PI / 180);
      const r1 = R + 1, r2 = R + (tier >= 8 ? 6 : 4.5);
      rays.push(`M${(cx + r1 * Math.cos(a)).toFixed(1)} ${(cy + r1 * Math.sin(a)).toFixed(1)} L${(cx + r2 * Math.cos(a)).toFixed(1)} ${(cy + r2 * Math.sin(a)).toFixed(1)}`);
    }
    parts.push(`<path class="sf-bd__rays" d="${rays.join(' ')}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/>`);
  }
  // disc
  if (tier === 5) {
    const sc: string[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * (Math.PI / 180);
      sc.push(`<circle cx="${(cx + R * Math.cos(a)).toFixed(1)}" cy="${(cy + R * Math.sin(a)).toFixed(1)}" r="3.6" fill="currentColor"/>`);
    }
    parts.push(sc.join(''));
  }
  if (tier === 2) {
    const n: string[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * (Math.PI / 180);
      n.push(`<rect x="${(cx + (R + 0.5) * Math.cos(a) - 1.8).toFixed(1)}" y="${(cy + (R + 0.5) * Math.sin(a) - 1.8).toFixed(1)}" width="3.6" height="3.6" fill="currentColor" transform="rotate(${i * 30} ${(cx + (R + 0.5) * Math.cos(a)).toFixed(1)} ${(cy + (R + 0.5) * Math.sin(a)).toFixed(1)})"/>`);
    }
    parts.push(n.join(''));
  }
  if (tier === 6) parts.push(`<path d="M24 9 L37 17 V43 L24 51 L11 43 V17 Z" fill="currentColor"/>`);
  else parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="currentColor"/>`);
  if (tier >= 8) parts.push(`<path d="M7 40 C2 32 4 22 11 15 M41 40 C46 32 44 22 37 15" fill="none" stroke="${SHINE}" stroke-width="2" stroke-linecap="round"/>`);
  // inner ink
  if (tier === 0) {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="12" fill="none" stroke="${INK}" stroke-width="1.4" opacity="0.5"/><path d="M18 26 C21 24 27 24 30 26 M17 31 C21 29 27 29 31 31 M19 36 C22 34 26 34 29 36" stroke="${INK}" stroke-width="1.2" fill="none" opacity="0.45"/>`);
  } else if (tier === 6) {
    parts.push(`<path d="M24 14 L33 20 V40 L24 46 L15 40 V20 Z" fill="${INK}" opacity="0.8"/><path d="M15 20 H33 M24 14 V46 M15 40 L24 30 L33 40 M15 20 L24 30 L33 20" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linejoin="round"/>`);
  } else {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R - 4}" fill="${INK}" opacity="0.3"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R - 4}" fill="none" stroke="${INK}" stroke-width="1.2" opacity="0.7"/>`);
  }
  if (tier === 1) parts.push(`<path d="M24 22 V38 M17 30 H31" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`);
  if (tier === 2) parts.push(`<path d="M24 22 V38 M17 30 H31" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="3" fill="${INK}"/>`);
  if (tier === 3) parts.push(`<path d="M24 20 V40 M16 24 L32 36 M32 24 L16 36" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
  if (tier === 4) parts.push(`<path d="${STAR(cx, cy, 10)}" fill="${INK}"/>`);
  if (tier === 5) parts.push(`<path d="${STAR(cx, cy, 10)}" fill="${INK}"/><circle cx="${cx}" cy="${cy}" r="3" fill="currentColor"/>`);
  if (tier === 7) parts.push(`<path d="${STAR(cx, cy, 11)}" fill="${INK}"/><circle cx="${cx}" cy="${cy}" r="3.4" fill="currentColor"/>`);
  if (tier === 8) parts.push(`<path d="M16 22 L19 16 L24 21 L29 16 L32 22 Z" fill="${SHINE}"/><path d="${STAR(cx, cy + 4, 8)}" fill="${INK}"/>`);
  return parts.join('');
}

/** Unranked = empty outline with a dash; Trained = filled-less outline with a check (worked, not yet ranked). */
function plain(family: BadgeFamily, state: 'unranked' | 'trained'): string {
  const outline = family === 'strength'
    ? `<path d="${BODY}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="${state === 'unranked' ? '4 3' : '0'}" stroke-linejoin="round"/>`
    : `<circle cx="24" cy="30" r="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="${state === 'unranked' ? '4 3' : '0'}"/>`;
  const mark = state === 'unranked'
    ? `<path d="M18 30 H30" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`
    : `<path d="M16 30 L22 36 L33 22" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  return outline + mark;
}

/** Inline SVG markup for one emblem. `tier` is used only when state is 'tier'. Decorative: the caller writes the name. */
export function badgeSvg(family: BadgeFamily, state: BadgeState, tier = 0, cls = ''): string {
  const inner = state === 'tier'
    ? (family === 'strength' ? shield(tier) : medallion(tier))
    : plain(family, state);
  const glow = state === 'tier' && tier === 8 ? ' sf-bd__art--olympian' : '';
  // Idle motion hooks (CSS decides if and how they move; none under reduced motion): a twinkle on Gold and up.
  const spark = state === 'tier' && tier >= 4
    ? `<path class="sf-bd__spark" d="M40 6 L41.6 10.4 L46 12 L41.6 13.6 L40 18 L38.4 13.6 L34 12 L38.4 10.4 Z" fill="${SHINE}"/>`
    : '';
  return `<svg class="sf-bd__art${glow} ${cls}" viewBox="-2 -2 52 60" aria-hidden="true" focusable="false">${inner}${spark}</svg>`;
}
