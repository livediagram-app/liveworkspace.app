import { describe, expect, it } from 'vitest';
import { heldRequest } from './held-request';

// The hold itself is proven against a real stalled host in packages/cli-kit/src/transport-stall.test.ts.
describe('heldRequest', () => {
  it('makes the request asked for, which its signal ends, released or not', () => {
    for (const release of [false, true]) {
      const control = new AbortController();
      const held = heldRequest('https://api.test/x', { method: 'POST', signal: control.signal });
      if (release) held.release();
      expect([held.request.method, held.request.url]).toEqual(['POST', 'https://api.test/x']);
      control.abort();
      expect(held.request.signal.aborted).toBe(true);
    }
  });
});
