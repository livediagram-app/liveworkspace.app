import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { requestRowHref } from './rows';

afterEach(() => vi.unstubAllGlobals());

describe('requestRowHref', () => {
  it('opens an app with no Inbox in liveworkspace.app’s, staging’s from staging', () => {
    const href = () => requestRowHref('livehuddle', 'k 1', 'livediagram');
    expect(href()).toBe(`${PLATFORM_SITE.url}/explorer/inbox?at=k%201`);
    vi.stubGlobal('window', { location: { host: 'staging.livediagram.app' } });
    expect(href()).toBe('https://staging.liveworkspace.app/explorer/inbox?at=k%201');
  });
});
