// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAST_APP_KEY, readLastApp, rememberApp } from './arrival';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the last app this browser came from', () => {
  it('is read back once remembered, and only while it names an app', () => {
    expect(readLastApp()).toBeNull();
    rememberApp('livemanage');
    expect(readLastApp()).toBe('livemanage');
    localStorage.setItem(LAST_APP_KEY, 'liveworkspace');
    expect(readLastApp()).toBeNull();
  });

  it('is none where the browser refuses storage', () => {
    for (const method of ['getItem', 'setItem'] as const)
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('refused');
      });
    expect(() => rememberApp('livemanage')).not.toThrow();
    expect(readLastApp()).toBeNull();
  });
});
