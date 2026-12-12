// @vitest-environment happy-dom
// Phase 128-b: approved badge art wired in, Strength and Experience on two routes, tier name always written, unlock off under reduced motion.
import { readFileSync } from 'node:fs';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { Crest } from '../../src/pages/badges/Crest';
import { badgeSvg } from '../../src/pages/badges/badgeArt';
import { experienceRows } from '../../src/pages/badges/badgesModel';
import { ROUTES } from '../../src/app/routes';
import { PAGE_TIPS, tipForPath } from '../../src/shared/tips';
import { en } from '../../src/i18n/en';
import type { BadgeResult } from '../../src/shared/badges';

let root: HTMLElement | null = null;
const mount = (node: preact.ComponentChild): HTMLElement => {
  root = document.createElement('div');
  document.body.appendChild(root);
  act(() => render(node, root!));
  return root;
};
afterEach(() => { if (root) { render(null, root); root.remove(); root = null; } });

const NAMES = ['Wood', 'Beginner', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Olympian'];

describe('Crest uses the approved art and always writes the tier name', () => {
  for (const family of ['strength', 'experience'] as const) {
    it(`${family}: nine tiers draw distinct art and each name is in the text`, () => {
      const seen = new Set<string>();
      NAMES.forEach((name, tier) => {
        const el = mount(<Crest tier={tier} family={family} />);
        expect(el.textContent).toContain(name);
        expect(el.querySelector('svg')).not.toBeNull();
        expect(el.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        seen.add(el.querySelector('svg')!.outerHTML);
        render(null, root!);
        root!.remove();
        root = null;
      });
      expect(seen.size).toBe(9);
    });
    it(`${family}: Unranked and Trained have their own art and words`, () => {
      const un = mount(<Crest tier={null} family={family} />);
      expect(un.textContent).toContain('Unranked');
      const unSvg = un.querySelector('svg')!.outerHTML;
      expect(unSvg).toContain('stroke-dasharray="4 3"');
      render(null, root!); root!.remove(); root = null;
      const tr = mount(<Crest tier={null} trained family={family} />);
      expect(tr.textContent).toContain('Trained');
      expect(tr.querySelector('svg')!.outerHTML).not.toBe(unSvg);
    });
  }
  it('strength is a shield and experience a medallion (different silhouettes)', () => {
    expect(badgeSvg('strength', 'tier', 3)).not.toBe(badgeSvg('experience', 'tier', 3));
    expect(badgeSvg('strength', 'tier', 3)).toContain('M24 4 L42 10');
    expect(badgeSvg('experience', 'tier', 3)).toContain('<circle cx="24" cy="30" r="19"');
  });
  it('hideName leaves the SVG only, unlock adds the animation class', () => {
    const el = mount(<Crest tier={4} hideName unlock />);
    expect(el.querySelector('.sf-bd__crest-name')).toBeNull();
    expect(el.querySelector('.sf-bd__unlock')).not.toBeNull();
  });
  it('art has no hex colour and Diamond takes the light-blue token (never violet)', () => {
    for (const fam of ['strength', 'experience'] as const) for (let t = 0; t < 9; t++) expect(badgeSvg(fam, 'tier', t)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    const css = readFileSync('src/ui/styles/tokens.css', 'utf8');
    expect(css).toMatch(/--tier-diamond:\s*#8ec5e8/i);
    expect(readFileSync('src/ui/styles/body.css', 'utf8')).toContain('.sf-bd__t--6 { color: var(--tier-diamond); }');
  });
});

describe('two routes, one flag, tips', () => {
  it('Strength keeps /profile/muscles and Experience has /profile/experience, both on muscle_badges', () => {
    const s = ROUTES.find((r) => r.path === '/profile/muscles')!;
    const e = ROUTES.find((r) => r.path === '/profile/experience')!;
    expect(s.feature).toBe('muscle_badges');
    expect(e.feature).toBe('muscle_badges');
    expect(e.id).not.toBe(s.id);
    expect(e.id).toBe('muscle-experience');
  });
  it('each route has its own page tip and its strings exist', () => {
    expect(tipForPath('/profile/muscles')!.id).toBe('badges');
    expect(tipForPath('/profile/experience')!.id).toBe('experience');
    const tip = PAGE_TIPS.find((p) => p.id === 'experience')!;
    expect(tip.titleKey in en).toBe(true);
    expect(tip.bodyKey in en).toBe(true);
    for (const k of ['page.badges.title', 'page.experience.title', 'badge.strength.explain', 'badge.exp.explain', 'badge.exp.list']) expect(k in en, k).toBe(true);
  });
});

describe('experienceRows', () => {
  it('keeps muscles with experience, highest tier first, ties by id', () => {
    const result = { experience: { muscles: { b: { mp: 5, tier: 2, progress: 0.2, toNext: 3 }, a: { mp: 5, tier: 2, progress: 0.5, toNext: 1 }, c: { mp: 9, tier: 4, progress: 0, toNext: 7 }, z: { mp: 0, tier: 0, progress: 0, toNext: 1 } } } } as unknown as BadgeResult;
    expect(experienceRows(result).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('unlock animation respects reduced motion', () => {
  it('the CSS switches every badge animation off for the system setting and the in-app Motion setting', () => {
    const css = readFileSync('src/ui/styles/body.css', 'utf8');
    expect(css).toContain('@keyframes sf-bd-unlock');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*\.sf-bd__unlock[^}]*animation: none/);
    expect(css).toContain(":root[data-motion='reduced'] .sf-bd__unlock");
  });
});
