import { describe, expect, it } from 'vitest';
import { SERVER_EMITTED_EVENT_PAIRS } from '@liveworkspace/api-schema/server-emitted-events';
import { TELEMETRY_ACTIONS, TELEMETRY_CATEGORIES } from './telemetry-schema';

describe('the shared server-emitted pairs', () => {
  it('only name pairs from the closed vocabulary', () => {
    for (const pair of SERVER_EMITTED_EVENT_PAIRS) {
      const [category, action] = pair.split('·');
      expect(TELEMETRY_CATEGORIES).toContain(category);
      expect(TELEMETRY_ACTIONS).toContain(action);
    }
  });
});
