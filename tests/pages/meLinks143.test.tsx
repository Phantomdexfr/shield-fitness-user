// @vitest-environment happy-dom
// Phase 143: Body stats and Protein and water live on Me, not on Progress.
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { Router } from 'wouter-preact';
import { memoryLocation } from 'wouter-preact/memory-location';
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import MePage, { ME_LINKS, splitMeGroups } from '../../src/pages/MePage';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { DEFAULT_SWITCHES, allSwitches } from '../../src/shared/ux';
import { setPolicyResolver } from '../../src/app/flags';
import { PREMIUM_ICON } from '../../src/ui/icons/premiumMap';
import { t } from '../../src/i18n';

const host = document.createElement('div');
document.body.appendChild(host);
beforeAll(() => {
  onUxChange(applyUx);
});
afterEach(() => {
  render(null, host);
  setPolicyResolver(null);
});

const at = (path: string, ui: preact.ComponentChild) => <Router hook={memoryLocation({ path }).hook}>{ui}</Router>;
const hrefs = () => [...host.querySelectorAll('a.sf-st__group')].map((n) => n.getAttribute('href'));

describe('Progress hub (source)', () => {
  const src = readFileSync('src/pages/progress/ProgressHub.tsx', 'utf8');
  test('has neither the Body stats row nor the Protein and water row', () => {
    expect(src).not.toContain('href="/progress/body"');
    expect(src).not.toContain('href="/intake"');
    expect(src).not.toContain('prog.links.body');
    expect(src).not.toContain('prog.links.intake');
  });
  test('keeps its other links', () => {
    for (const to of ['/goals', '/progress/photos', '/progress/records', '/history', '/progress/recap']) expect(src).toContain(to);
  });
});

describe('Me links (pure)', () => {
  test('Body stats is a Me link on the body_stats feature, next to Goals and Protein and water', () => {
    const i = ME_LINKS.findIndex((l) => l.to === '/progress/body');
    expect(i).toBeGreaterThan(-1);
    expect(ME_LINKS[i]!.feature).toBe('body_stats');
    expect(ME_LINKS[i]!.key).toBe('me.body');
    expect(ME_LINKS[i - 1]!.to).toBe('/goals');
    expect(ME_LINKS[i + 1]!.to).toBe('/intake');
    expect(ME_LINKS.find((l) => l.to === '/intake')!.feature).toBe('intake');
  });
  test('splitMeGroups still groups right: Goals, Body stats and Food share group two, Gym starts group three', () => {
    const groups = splitMeGroups(ME_LINKS);
    expect(groups.length).toBe(3);
    expect(groups.flat().map((l) => l.to)).toEqual(ME_LINKS.map((l) => l.to));
    expect(groups[1]!.map((l) => l.to).slice(0, 3)).toEqual(['/goals', '/progress/body', '/intake']);
    expect(groups[2]![0]!.to).toBe('/gym');
  });
  test('the new row has a label and a Premium icon', () => {
    expect(t('me.body')).toBe('Body stats');
    expect(PREMIUM_ICON['me.body']).toBeDefined();
  });
});

describe('Me page', () => {
  test('Premium shows both rows, and both open their pages', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => { render(at('/me', <MePage />), host); });
    const h = hrefs();
    expect(h).toContain('/progress/body');
    expect(h).toContain('/intake');
    const body = host.querySelector('a.sf-st__group[href="/progress/body"]');
    expect(body?.textContent).toContain('Body stats');
  });
  test('Classic shows the same rows', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => { render(at('/me', <MePage />), host); });
    const a = hrefs();
    applyUx(allSwitches(false));
    await act(async () => { render(null, host); render(at('/me', <MePage />), host); });
    expect(hrefs()).toEqual(a);
  });
  test('a feature that is off hides its own row only', async () => {
    applyUx(DEFAULT_SWITCHES);
    setPolicyResolver((key) => (key === 'body_stats' ? false : undefined));
    await act(async () => { render(at('/me', <MePage />), host); });
    expect(hrefs()).not.toContain('/progress/body');
    expect(hrefs()).toContain('/intake');
    render(null, host);
    setPolicyResolver((key) => (key === 'intake' ? false : undefined));
    await act(async () => { render(at('/me', <MePage />), host); });
    expect(hrefs()).toContain('/progress/body');
    expect(hrefs()).not.toContain('/intake');
  });
});

describe('Page tips', () => {
  test('the Progress and Me tips match where the links are now', () => {
    expect(t('tips.progress.body')).toContain('Me tab');
    expect(t('tips.me.body')).toContain('body stats');
  });
});
