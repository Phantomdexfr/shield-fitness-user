// Phase 202: how old the copy on screen is, for the banner. Pure.
export type Age = { unit: 'now' } | { unit: 'min' | 'hour' | 'day'; n: number };

export function copyAge(seenAt: number, now: number): Age {
  const min = Math.floor(Math.max(0, now - seenAt) / 60_000);
  if (min < 1) return { unit: 'now' };
  if (min < 60) return { unit: 'min', n: min };
  if (min < 24 * 60) return { unit: 'hour', n: Math.floor(min / 60) };
  return { unit: 'day', n: Math.floor(min / (24 * 60)) };
}
