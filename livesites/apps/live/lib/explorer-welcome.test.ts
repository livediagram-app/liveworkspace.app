import { describe, expect, it } from 'vitest';
import { siteStartOf } from '@livesites/templates/site';
import file from '@livesites/templates/welcome.json';
import { loadWelcome, welcomeManifest } from './explorer-welcome';

describe("livesites's first-run welcome", () => {
  it('offers blanks and templates made here, and searches the New wizard', () => {
    const manifest = welcomeManifest(file);
    expect(manifest.name).toBe('livesites');
    expect(manifest.blanks.length).toBeGreaterThan(0);
    expect(manifest.popular.length).toBeGreaterThan(0);
    for (const start of [...manifest.blanks, ...manifest.popular])
      expect(start.href).toMatch(/^\/new\?/);
    expect(manifest.searchHref('logo mark')).toBe('/new?q=logo%20mark');
  });

  it('opens every start on a site: a blank on the Blank Site, a template on a site template', () => {
    const template = (href: string) =>
      siteStartOf(new URL(href, 'https://x').searchParams.get('template'));
    for (const s of file.blanks) expect(template(s.href)).toHaveProperty('blank');
    for (const s of file.popular) expect(template(s.href)).toHaveProperty('template');
  });

  it('loads once', async () => {
    const [a, b] = await Promise.all([loadWelcome(), loadWelcome()]);
    expect(a).not.toBeNull();
    expect(a).toBe(b);
  });
});
