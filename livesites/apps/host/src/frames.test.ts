// A page's own frames (docs/specs/040-publishing/hosting.md "Headers", docs/specs/030-site/video-and-embeds.md
// "Containment"): only what its build kept beside it and its site's list both name, and none on a free address.
import { describe, expect, it } from 'vitest';
import { FREE_ADDRESS_SANDBOX, securityHeaders, withFrames } from './headers';

const YT = 'https://www.youtube-nocookie.com';
const WEB = 'https://tablebell.example.com';
const csp = (h: Headers) => h.get('Content-Security-Policy') ?? '';
const policy = (
  frames: string | undefined,
  allowed: string[],
  at: { free?: boolean; local?: boolean } = {},
) =>
  csp(
    withFrames(securityHeaders(!!at.free), { frameOrigins: allowed }, frames, {
      free: !!at.free,
      local: !!at.local,
    }),
  );

describe('a page’s frame-src', () => {
  it('names what the page uses, and nothing else the site does', () => {
    expect(policy(YT, [YT, WEB])).toContain(`; frame-src ${YT}; base-uri 'none'`);
    expect(policy(`${WEB} ${YT}`, [YT, WEB])).toContain(`frame-src ${WEB} ${YT};`);
  });

  it('is left out for a page with none, so no frame loads', () => {
    expect(policy(undefined, [YT])).not.toContain('frame-src');
    expect(policy(YT, [])).not.toContain('frame-src');
    expect(policy(undefined, [YT])).toContain("default-src 'none'");
  });

  it('can’t be added to by what is kept with a file', () => {
    for (const bad of [
      'https://a.example; script-src *',
      '*',
      'https:',
      'https://*.example.com',
      'http://a.example',
      'data:',
      "'unsafe-inline'",
    ]) {
      const p = policy(bad, bad.split(' ').concat(bad));
      expect(p, bad).not.toContain('frame-src');
      expect(p, bad).not.toContain('script-src *');
    }
  });

  it('is never given on a free address, whose sandbox stays as it was', () => {
    const p = policy(YT, [YT], { free: true });
    expect(p).not.toContain('frame-src');
    expect(p.startsWith(FREE_ADDRESS_SANDBOX)).toBe(true);
    expect(FREE_ADDRESS_SANDBOX).toBe(
      'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-top-navigation-to-custom-protocols',
    );
  });

  it('lets a development stack’s own apps in only there', () => {
    const app = 'http://localhost:3200';
    expect(policy(app, [app], { local: true })).toContain(`frame-src ${app};`);
    expect(policy(app, [app])).not.toContain('frame-src');
  });
});
