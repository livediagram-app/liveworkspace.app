import { readFileSync } from 'node:fs';
import { pageToMarkdown } from '@liveworkspace/agent-markdown/convert';
import { TOURS, tourLength, tourPreviewFile } from '@liveworkspace/marketing-site/lib/tours';
import { tourPreviewUrl } from '@liveworkspace/marketing-site/lib/tour-url';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { listedApps } from '@/lib/apps';
import { Apps, SCENES } from './Apps';
import type { AppTourSite } from './AppTour';

// liveworkspace/docs/specs/010-site/site.md "The front door" item 2 and docs/specs/006-media/tours.md "On
// liveworkspace.app's apps": each app's section shows its tour, playable with sound, and says in the page what it shows.
const html = renderToStaticMarkup(<Apps />);
const LISTED = listedApps('elsewhere').map((a) => a.name);
// The apps with a tour; one whose tour is not cut yet shows a scene in its place (SCENES).
const SITES = LISTED.filter((name): name is AppTourSite => name in TOURS);
const WAITING = LISTED.filter((name) => !(name in TOURS));

/** The part of the page that is one app's section. */
function section(site: string): string {
  const start = html.indexOf(`id="${site}"`);
  const next = LISTED[LISTED.indexOf(site) + 1];
  return html.slice(start, next ? html.indexOf(`id="${next}"`) : undefined);
}

describe('the apps’ tours on the front door', () => {
  it('has a tour for every listed app, or a scene in its place until it is cut', () => {
    expect(LISTED).toHaveLength(8);
    expect(SITES).toHaveLength(6);
    expect(WAITING).toEqual(['livesites', 'livepeople']);
    for (const site of WAITING) expect(SCENES[site], site).toBeDefined();
  });

  it.each(WAITING)('%s: its scene, one named picture, where the tour would be', (site) => {
    const part = section(site);
    expect(part).toMatch(
      /<figure class="[^"]*lg:row-start-1[^"]*"><div role="img" aria-label="[^"]+"/,
    );
    expect(part).not.toContain('<video');
    expect(part).not.toContain('aria-haspopup="dialog"');
  });

  it.each(SITES)(
    '%s: a muted inline preview on its poster, with nothing of the video loaded',
    (site) => {
      const part = section(site);
      expect(part).toMatch(
        /<video [^>]*muted=""[^>]*playsInline=""[^>]*loop=""[^>]*preload="none"/,
      );
      expect(part).not.toMatch(/<video [^>]*\ssrc=/);
      expect(part).toMatch(
        new RegExp(`<img [^>]*src="/tour-posters/${site}\\.webp"[^>]*loading="lazy"`),
      );
      expect(part).toContain('class="relative aspect-video"');
      expect(part).toMatch(
        new RegExp(
          `aria-describedby="${site}-tour-caption"[^>]*>.*<figcaption id="${site}-tour-caption"`,
          's',
        ),
      );
    },
  );

  it.each(SITES)('%s: plays with sound in the shared player, named with its length', (site) => {
    const part = section(site);
    const name = `Watch the ${site} tour, ${tourLength(TOURS[site].seconds)}`;
    expect(part).toMatch(new RegExp(`aria-haspopup="dialog" aria-label="${name}"`));
    expect(part.match(/aria-haspopup="dialog"/g)).toHaveLength(1);
    expect(part).toContain('Watch the tour');
  });

  it.each(SITES)(
    '%s: the tour in words, closed, and its VideoObject with its own poster',
    (site) => {
      const part = section(site);
      expect(part).toMatch(
        new RegExp(
          `<details[^>]*>.*Read the tour: what the ${tourLength(TOURS[site].seconds)} video shows`,
          's',
        ),
      );
      expect(part).not.toMatch(/<details[^>]* open/);
      const ld = /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s.exec(part);
      const data = JSON.parse(ld![1]!.replace(/\\u003c/g, '<')) as {
        '@type': string;
        name: string;
        thumbnailUrl: string[];
        hasPart: { name: string; url: string }[];
      };
      expect(data['@type']).toBe('VideoObject');
      expect(data.name).toBe(`${site} tour`);
      expect(data.thumbnailUrl).toEqual([`${PLATFORM_SITE.url}/tour-posters/${site}.webp`]);
      expect(data.hasPart.map((c) => c.name)).toEqual(TOURS[site].chapters.map((c) => c.name));
      expect(data.hasPart[0]!.url).toBe(`${PLATFORM_SITE.url}#${site}`);
    },
  );

  it('puts every tour, its length, its line and its chapters in the page’s Markdown for agents', () => {
    const page = pageToMarkdown(
      `<html><head><title>liveworkspace</title></head><body><main>${html}</main></body></html>`,
      PLATFORM_SITE.url,
    );
    const markdown = page!.markdown;
    for (const site of SITES) {
      expect(markdown).toContain(`The ${site} tour: `);
      expect(markdown).toContain(
        `Read the tour: what the ${tourLength(TOURS[site].seconds)} video shows`,
      );
      for (const chapter of TOURS[site].chapters) expect(markdown, site).toContain(chapter.name);
    }
  });

  it.each(SITES)(
    '%s: previews the muted copy from the tours route, staging’s from staging',
    (site) => {
      expect(tourPreviewFile(site)).toBe(TOURS[site].file.replace(/\.mp4$/, '-720p-muted.mp4'));
      expect(tourPreviewUrl(site, 'www.liveworkspace.app')).toBe(
        `${PLATFORM_SITE.url}/api/media/tours/${tourPreviewFile(site)}`,
      );
      expect(tourPreviewUrl(site, 'staging.liveworkspace.app')).toBe(
        `https://staging.liveworkspace.app/api/media/tours/${tourPreviewFile(site)}`,
      );
    },
  );
});

// Work Tracker 1855: from lg the copy spans the preview's row and the summary's row, and the open words run in a row of
// their own under both columns, so opening them never moves the copy beside the preview, on either side.
describe('the transcript beside the copy', () => {
  /** The class of the first element in a section whose class matches. */
  const classOf = (part: string, re: RegExp) =>
    [...part.matchAll(/class="([^"]*)"/g)].map((m) => m[1]!).find((c) => re.test(c));

  it.each(SITES.map((site, i) => [site, i % 2 === 1] as const))(
    '%s (mirrored: %s): the words open under both columns, the copy stays put',
    (site, mirrored) => {
      const part = section(site);
      const grid = classOf(part, /lg:grid /)!;
      expect(grid).toContain('lg:grid-rows-[auto_2.75rem_auto]');
      expect(grid).not.toContain('items-center');
      const copy = classOf(part, /lg:row-span-2 lg:row-start-1/)!;
      expect(copy).toContain('lg:self-center');
      expect(copy).toContain(mirrored ? 'lg:col-start-2' : 'lg:col-start-1');
      const figure = part.match(/<figure class="([^"]*)"/)![1]!;
      expect(figure).toContain('lg:row-start-1');
      expect(figure).toContain(mirrored ? 'lg:col-start-1' : 'lg:col-start-2');
      const words = classOf(part, /lg:col-span-full/)!;
      expect(words).toContain('lg:row-start-2');
      const summary = part.match(/<summary class="([^"]*)"/)![1]!;
      expect(summary).toContain('lg:w-[calc((100%-3.5rem)*6/11)]');
      expect(summary.includes('lg:ml-auto')).toBe(!mirrored);
    },
  );
});

describe('the apps’ posters', () => {
  // The front door's copy of each app's poster is the app's own, byte for byte, so the two never drift apart.
  it.each(SITES)('%s: the same file as its own site’s', (site) => {
    const copy = readFileSync(new URL(`../../public/tour-posters/${site}.webp`, import.meta.url));
    const own = readFileSync(
      new URL(`../../../../../${site}/apps/marketing/public/tour-poster.webp`, import.meta.url),
    );
    expect(copy.equals(own)).toBe(true);
  });
});
