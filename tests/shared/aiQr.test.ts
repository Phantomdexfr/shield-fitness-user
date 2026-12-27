// Phase 193: a QR picture holding SFAI1 text decodes to the same text, and the parser reads it.
import { describe, expect, it } from 'vitest';
import qrcode from 'qrcode-generator';
import { decodeQr } from '../../src/pages/share/readQr';
import { DEFAULT_AI_MACHINES } from '../../src/shared/aiPlan/machines';
import { parsePlan } from '../../src/shared/aiPlan/parse';

/** Black on white RGBA, `px` pixels per module, with the 4-module quiet zone. */
function picture(text: string, px = 4) {
  qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)]; // UTF-8, as other QR makers do
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const side = (n + 8) * px;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y += 1)
    for (let x = 0; x < side; x += 1) {
      const r = Math.floor(y / px) - 4;
      const c = Math.floor(x / px) - 4;
      if (r >= 0 && r < n && c >= 0 && c < n && q.isDark(r, c)) data.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
  return { data, side };
}

const CODE = `SFAI1
NAME|Push Pull Legs
DAY|D1|Push|mon
EX|bench|4|6-10|150|pause – “chest”
END|1`;

describe('QR input', () => {
  it('reads the sample code back exactly, and the parser accepts it', async () => {
    const { data, side } = picture(CODE);
    const text = await decodeQr(data, side, side);
    expect(text).toBe(CODE);
    const r = parsePlan(text!, { library: [{ slug: 'bench', name: 'Bench', machine: '' }], own: [], muscleIds: ['chest'], machineSlugs: [], settings: DEFAULT_AI_MACHINES });
    expect(r.ok).toBe(true);
  });

  it('reads a long plan (a dense code)', async () => {
    const lines = Array.from({ length: 40 }, (_, i) => `EX|barbell-bench-press-${i}|4|6-10|150|`).join('\n');
    const long = `SFAI1\nNAME|Long\nDAY|D1|All|-\n${lines}\nEND|40`;
    const { data, side } = picture(long, 3);
    expect(await decodeQr(data, side, side)).toBe(long);
  });

  it('gives null when there is no QR', async () => {
    expect(await decodeQr(new Uint8ClampedArray(100 * 100 * 4).fill(255), 100, 100)).toBeNull();
  });
});
