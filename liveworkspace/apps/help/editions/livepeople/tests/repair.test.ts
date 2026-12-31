import { describe, expect, it } from 'vitest';
import { isRepairClearable, REPAIR_PROBE } from '@/editions/livepeople/lib/repair';

describe('isRepairClearable', () => {
  it('clears livepeople’s own settings and its probe', () => {
    for (const key of ['livepeople:v2:ui-mode', 'livepeople:user-preferences:v1', REPAIR_PROBE])
      expect(isRepairClearable(key), key).toBe(true);
  });

  it('leaves the sign-in, and every other app, alone', () => {
    for (const key of ['__clerk_environment', 'theme', 'livediagram:v2:ui-mode'])
      expect(isRepairClearable(key), key).toBe(false);
  });
});
