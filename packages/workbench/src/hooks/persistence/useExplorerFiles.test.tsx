// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../bindings', () => ({
  workbench: { api: { currentBearer: () => 'bearer' } },
}));
vi.mock('../../components/chrome/auth-routes', () => ({
  useAuthHrefs: () => ({ signInHref: '/sign-in' }),
}));
const { manageFiles, useExplorerFiles } = await import('./useExplorerFiles');

afterEach(() => vi.restoreAllMocks());

describe('files in an editor’s Explorer', () => {
  it('asks as the person, through the app’s own router, and keeps no address', async () => {
    const { result, rerender } = renderHook((on: boolean | undefined) => useExplorerFiles(on), {
      initialProps: true,
    });
    const first = result.current;
    expect(first).toMatchObject({ signedIn: true, signInHref: '/sign-in' });
    expect(first.baseUrl).toMatch(/\/previews\/files$/);
    expect(first.address).toBeUndefined();
    expect(await first.getToken()).toBe('bearer');
    rerender(true);
    expect(result.current).toBe(first);
  });

  it('manages a space’s files in the whole Explorer, in a tab of its own', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    manageFiles('t1');
    const [href, target] = open.mock.calls[0]!;
    expect(String(href)).toContain('t1');
    expect(decodeURIComponent(String(href))).toContain('opens-in:file');
    expect(target).toBe('_blank');
  });
});
