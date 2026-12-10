import { describe, expect, it, vi } from 'vitest';
import { serveExternal, trustedOrigins } from './external';

// Settings › Browser Extension's `hello` (extension.md "Talking to the sites"): answered for the sites' own origins
// only.
describe('serveExternal', () => {
  const listen = () => serveExternal('2.4.0', trustedOrigins('production'));

  it('answers hello from a liveworkspace site with its version', () => {
    const respond = vi.fn();
    for (const origin of ['https://www.liveworkspace.app', 'https://www.livediagram.app']) {
      expect(listen()({ type: 'hello' }, { origin }, respond)).toBe(false);
    }
    expect(respond).toHaveBeenCalledTimes(2);
    expect(respond).toHaveBeenCalledWith({ type: 'hello', version: '2.4.0' });
  });

  it('reads the origin from the URL when the browser gives no origin', () => {
    const respond = vi.fn();
    listen()({ type: 'hello' }, { url: 'https://www.liveplanner.app/p/1?x' }, respond);
    expect(respond).toHaveBeenCalledWith({ type: 'hello', version: '2.4.0' });
  });

  it('says nothing to any other site, an unreadable sender or an unknown message', () => {
    const respond = vi.fn();
    const serve = listen();
    serve({ type: 'hello' }, { origin: 'https://evil.example' }, respond);
    serve({ type: 'hello' }, { origin: 'https://liveworkspace.app.evil.example' }, respond);
    serve({ type: 'hello' }, { url: 'not a url' }, respond);
    serve({ type: 'hello' }, {}, respond);
    serve({ type: 'settings' }, { origin: 'https://www.liveworkspace.app' }, respond);
    serve(null, { origin: 'https://www.liveworkspace.app' }, respond);
    serve('hello', { origin: 'https://www.liveworkspace.app' }, respond);
    expect(respond).not.toHaveBeenCalled();
  });

  it('trusts the local port blocks in a development build, and not the live sites', () => {
    const local = trustedOrigins('development');
    expect(local.has('http://localhost:3000')).toBe(true);
    expect(local.has('https://www.liveworkspace.app')).toBe(false);
    expect(trustedOrigins('production').size).toBe(7);
  });

  it('trusts this build’s sites by default', () => {
    const respond = vi.fn();
    serveExternal('1.0.0')({ type: 'hello' }, { origin: 'https://www.liveworkspace.app' }, respond);
    expect(respond).toHaveBeenCalledWith({ type: 'hello', version: '1.0.0' });
  });
});
