// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_ASK_BOOT_SCRIPT } from './pre-hydration-scripts';

// The session asked for before the editor's code loads (docs/specs/014-identity/auth-and-guest-access.md "Sign-in is
// always on"): on a document's address with the signed-in hint, the one POST /api/auth/token goes out from the page's
// head, so a signed-in warm open's wait for the session runs beside the code's download and boot, not after it.
const run = (path: string) => {
  window.history.replaceState(null, '', path);
  // The script ships as text in the page head; running that text is the test.
  // oxlint-disable-next-line typescript/no-implied-eval, typescript/no-unsafe-call -- running the shipped script text is the test
  new Function(TOKEN_ASK_BOOT_SCRIPT)();
  return (window as { __ldiaToken?: Promise<Response> }).__ldiaToken;
};
const HINT_OFF = 'ld_signed_in=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';

describe('the token ask boot script', () => {
  afterEach(() => {
    (window as { __ldiaToken?: unknown }).__ldiaToken = undefined;
    document.cookie = HINT_OFF;
    vi.unstubAllGlobals();
  });

  it('asks for the session on a document’s address when the hint says signed in', async () => {
    const answer = new Response('{}');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answer),
    );
    document.cookie = 'ld_signed_in=1; path=/';
    const early = run('/document/p1');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/token',
      expect.objectContaining({ method: 'POST', credentials: 'same-origin', cache: 'no-store' }),
    );
    await expect(early).resolves.toBe(answer);
  });

  it('asks nothing without the hint, or with it at 0: a guest makes no auth request', () => {
    vi.stubGlobal('fetch', vi.fn());
    expect(run('/document/p1')).toBeUndefined();
    document.cookie = 'ld_signed_in=0; path=/';
    expect(run('/document/p1')).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks nothing off a document’s address: those pages ask from the bridge as before', () => {
    vi.stubGlobal('fetch', vi.fn());
    document.cookie = 'ld_signed_in=1; path=/';
    expect(run('/new')).toBeUndefined();
    expect(run('/embed/workbench')).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps a failed ask from reading as an unhandled rejection', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.reject(new TypeError('offline'))),
      );
      document.cookie = 'ld_signed_in=1; path=/';
      const early = run('/document/p1');
      await new Promise((r) => setTimeout(r, 0));
      expect(unhandled).not.toHaveBeenCalled();
      await expect(early).rejects.toThrow('offline');
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('is inlined in the layout’s head, and left out of a build signed in by the e2e bridge', () => {
    const layout = readFileSync(join(__dirname, 'layout.tsx'), 'utf8');
    expect(layout).toContain(
      '{e2eAuthEnabled ? null : <script {...htmlProps(TOKEN_ASK_BOOT_SCRIPT)} />}',
    );
    expect(layout.indexOf('TOKEN_ASK_BOOT_SCRIPT)} />')).toBeLessThan(layout.indexOf('</head>'));
  });
});
