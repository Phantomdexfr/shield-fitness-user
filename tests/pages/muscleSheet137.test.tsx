// @vitest-environment happy-dom
// Phase 137: a muscle tap opens the half-height list sheet in BOTH Body modes (Premium); Exercise and Machine variants; pinned "Open muscle page"; close restores.
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { applyUx } from '../../src/app/appearance';
import { DEFAULT_SWITCHES, allSwitches } from '../../src/shared/ux';
import { loadLabData, type LabData } from '../../src/data/repos/lab';
import { MuscleSheet } from '../../src/pages/body/LabPanel';
import MuscleLab from '../../src/pages/body/MuscleLab';
import { loadFigure } from '../../src/ui/body';
import { t } from '../../src/i18n';

const host = document.createElement('div');
document.body.appendChild(host);
afterEach(() => { render(null, host); document.body.querySelectorAll('.sf-overlay').forEach((n) => n.remove()); });
const q = (s: string) => document.body.querySelector(s) as HTMLElement | null;
const qa = (s: string) => [...document.body.querySelectorAll(s)] as HTMLElement[];
const settle = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise((r) => setTimeout(r, 25)); }); };

let data: LabData;
beforeAll(async () => { data = await loadLabData(); await loadFigure('male', 'front'); await loadFigure('male', 'back'); });

describe('MuscleSheet (Phase 137)', () => {
  test('Exercise variant: compact list in a medium sheet, footer "Open muscle page" pinned outside the body', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => render(<MuscleSheet data={data} muscle="chest" onClose={() => undefined} onPickMuscle={() => undefined} />, host));
    await settle();
    const sheet = q('.sf-sheet')!;
    expect(sheet.getAttribute('data-detent')).toBe('medium');
    expect(qa('.sf-sheet__body a[href^="/exercise/"]').length).toBeGreaterThan(0);
    const foot = q('.sf-sheet__foot')!;
    expect(foot.textContent).toBe(t('lab.sheet.open'));
    expect(q('.sf-sheet__body')!.contains(foot)).toBe(false);
    expect(q('.sf-sheet__body .sf-lab__filters')).toBeNull(); // compact: no filter bar
  });
  test('Machine variant: the Machine toggle swaps the list to machines', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => render(<MuscleSheet data={data} muscle="chest" onClose={() => undefined} onPickMuscle={() => undefined} />, host));
    await settle();
    const machineBtn = qa('.sf-sheet [role=radio]').find((b) => b.textContent === t('lab.worked.machine'))!;
    await act(async () => machineBtn.click());
    await settle();
    expect(qa('.sf-sheet__body a[href^="/machine/"]').length).toBeGreaterThan(0);
    expect(qa('.sf-sheet__body a[href^="/exercise/"]').length).toBe(0);
  });
  test('no muscle: nothing open', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => render(<MuscleSheet data={data} muscle={undefined} onClose={() => undefined} onPickMuscle={() => undefined} />, host));
    expect(q('.sf-sheet')).toBeNull();
  });
});

describe('Body page tap (Phase 137)', () => {
  const tap = async () => {
    const u = q('path.sf-body__u[data-unit^="male_front:chest"]') ?? q('[data-unit][role=button]');
    for (const ty of ['pointerdown', 'pointerup']) await act(async () => { u!.dispatchEvent(new MouseEvent(ty, { bubbles: true, clientX: 0, clientY: 0 })); });
    await settle();
  };
  test('Find exercises: one tap opens the sheet with the list; closing clears it; another muscle opens again', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => render(<MuscleLab />, host));
    await settle();
    expect(q('.sf-sheet')).toBeNull();
    await tap();
    expect(q('.sf-sheet')).not.toBeNull();
    expect(qa('.sf-sheet__body a[href^="/exercise/"]').length).toBeGreaterThan(0);
    await act(async () => (q('.sf-sheet [aria-label="Close"], .sf-sheet button')! as HTMLElement).click());
    await settle();
    expect(q('.sf-sheet')).toBeNull();
    await tap();
    expect(q('.sf-sheet')).not.toBeNull();
  });
  test('Muscles worked: the figure is tappable and opens the same sheet', async () => {
    applyUx(DEFAULT_SWITCHES);
    await act(async () => render(<MuscleLab />, host));
    await settle();
    await act(async () => qa('[role=radio]').find((b) => b.textContent === t('lab.mode.worked'))!.click());
    await settle();
    await tap();
    expect(q('.sf-sheet')).not.toBeNull();
    expect(q('.sf-sheet__foot')!.textContent).toBe(t('lab.sheet.open'));
  });
  test('Classic: no sheet, the old inline panel appears under the figure', async () => {
    applyUx(allSwitches(false));
    await act(async () => render(<MuscleLab />, host));
    await settle();
    await tap();
    expect(q('.sf-sheet')).toBeNull();
    expect(q('.sf-lab__anchor .sf-lab__panel')).not.toBeNull();
  });
});
