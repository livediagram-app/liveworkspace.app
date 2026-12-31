// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Pick an App lists livesites in every build, with its guide count (liveworkspace/docs/specs/017-help/help-centre.md
// "Choosing an app"): only the header's site switcher and the footer leave it out.
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('Pick an App', () => {
  it.each(['production', 'staging', undefined])('built for %s, has livesites', async (env) => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', env);
    vi.resetModules();
    const { PickAnApp } = await import('./AllAppsHome');
    const html = renderToStaticMarkup(<PickAnApp counts={{ livesites: 12 }} />);
    expect(html.match(/data-pick-app="[a-z]+"/g)).toHaveLength(7);
    expect(html).toMatch(/href="https:\/\/www\.livesites\.app\/help\/"/);
    expect(html).toContain('Browse 12 guides');
  });
});

describe('the search box’s app switch', () => {
  it('built for production, lists livesites with its guide count', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', 'production');
    vi.resetModules();
    const { AppSwitch } = await import('./AppSwitch');
    const { HelpClientProvider } = await import('../client');
    const client = { facts: { scope: 'all', guideCounts: { livesites: 12 } }, track: vi.fn() };
    render(
      <HelpClientProvider value={client as never}>
        <AppSwitch />
      </HelpClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /choose an app/ }));
    const row = await screen.findByRole('menuitemradio', { name: /livesites/ });
    expect(row.textContent).toContain('12 guides');
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(8);
  });
});
