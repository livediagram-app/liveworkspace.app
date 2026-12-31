import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The All Apps help's footer leaves livesites out on staging and in production for now (liveworkspace/docs/specs/
// 002-architecture/integrating-an-app.md "Hidden in some places"); a local stack hides nothing.
describe('Help for Each App in the footer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['production', false],
    ['staging', false],
    [undefined, true],
  ])('built for %s, names livesites: %s', async (environment, named) => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', environment);
    vi.resetModules();
    const { Footer } = await import('../components/Footer');
    const html = renderToStaticMarkup(<Footer />);
    expect(html.includes('livesites')).toBe(named);
    expect(html).toContain('liveknowledge');
  });
});
