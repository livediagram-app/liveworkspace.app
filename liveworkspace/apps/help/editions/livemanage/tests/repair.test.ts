import { describe, expect, it } from 'vitest';
import { isRepairClearable, REPAIR_PROBE } from '@/editions/livemanage/lib/repair';

describe('isRepairClearable', () => {
  it('clears livemanage’s own settings and its probe', () => {
    for (const key of ['livemanage:v2:ui-mode', 'livemanage:user-preferences:v1', REPAIR_PROBE])
      expect(isRepairClearable(key), key).toBe(true);
  });

  it('leaves the sign-in, and every other app, alone', () => {
    for (const key of ['__clerk_environment', 'theme', 'livediagram:v2:ui-mode'])
      expect(isRepairClearable(key), key).toBe(false);
  });
});
