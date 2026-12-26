// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import type { SettingsRowBase } from './model';
import { SettingsRowShell } from './SettingsRowShell';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const hrefOf = (href: string) => {
  const row = { label: 'Usage', description: 'Events.', link: { href, label: 'See' } };
  render(<SettingsRowShell row={row as unknown as SettingsRowBase} control={null} />);
  const at = screen.getByRole('link', { name: /See/ }).getAttribute('href');
  cleanup();
  return at;
};

// liveworkspace/docs/specs/010-site/site-switcher.md: staging links to staging.
describe('a settings row’s link', () => {
  it('opens a liveworkspace.app page of this environment, and any other address as written', () => {
    const page = `${PLATFORM_SITE.url}/telemetry`;
    expect(hrefOf(page)).toBe(page);
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      host: 'staging.livediagram.app',
    });
    expect(hrefOf(page)).toBe('https://staging.liveworkspace.app/telemetry');
    expect(hrefOf('https://example.com/x')).toBe('https://example.com/x');
  });
});
