import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The header's code is in before the tests: its first import takes seconds, which on a busy machine outlasts a test's
// own limit. Each test still imports it again, for its own environment.
beforeAll(async () => {
  await import('./AppPageHeader');
}, 60_000);

// Where livesites is listed on liveworkspace.app (liveworkspace/docs/specs/002-architecture/integrating-an-app.md
// "Hidden in some places"), in a build for each environment: a local stack hides nothing, so only these see it.
describe.each([
  ['production', false],
  ['staging', false],
  [undefined, true],
])('built for %s', (environment, inThree) => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', environment);
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it(`names livesites in the footer: ${inThree}`, async () => {
    const { Footer } = await import('./Footer');
    const html = renderToStaticMarkup(<Footer />);
    expect(html.includes('livesites.app')).toBe(inThree);
    expect(html).toContain('liveknowledge.app');
  });

  it(`shows livesites's logo beside liveworkspace's in the header: ${inThree}`, async () => {
    const { AppPageHeader } = await import('./AppPageHeader');
    const from = (app: 'livesites' | 'livedesign') =>
      renderToStaticMarkup(<AppPageHeader app={app} marker="explorer" />);
    expect(from('livesites').includes('Back to livesites')).toBe(inThree);
    expect(from('livedesign')).toContain('Back to livedesign');
  });

  it('lists livesites on the front door, in the Explorer and in the Community', async () => {
    const { Apps } = await import('./landing/Apps');
    expect(renderToStaticMarkup(<Apps />)).toContain('livesites');
    const { searchEntries } = await import('@/lib/explorer/search');
    expect(searchEntries(null, true).map((e) => e.id)).toContain('app:livesites');
    const { LISTED_COMMUNITY_APPS } = await import('@liveworkspace/community');
    expect(LISTED_COMMUNITY_APPS).toContain('livesites.app');
    const { WELCOME_APPS } = await import('./welcome/stage-parts');
    expect(WELCOME_APPS).toContain('livesites');
  });
});
