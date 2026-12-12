// Phase 140-a: the cached frame-probe result, kept per device in the prefs store (row `device:tabProbe`). One small record.
import { prefsRepo } from '../local';
import { usableProbe, type ProbeRecord } from '../../shared/tabMotion';

const ID = 'device:tabProbe';

export async function readTabProbe(now: number): Promise<ProbeRecord | undefined> {
  try {
    return usableProbe((await prefsRepo.get(ID))?.value, now);
  } catch {
    return undefined;
  }
}

export async function writeTabProbe(rec: ProbeRecord): Promise<void> {
  try {
    await prefsRepo.put({ client_id: ID, value: rec } as never);
  } catch {
    /* a failed save only means the probe runs again next time */
  }
}
