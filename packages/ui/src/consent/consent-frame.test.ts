import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The editors' frame while the cookie choice shows (consent-frame.css): the strip is in the page's flow, so the
// editor's full-height frame gives up its height instead of running past the screen or sitting under the strip.
const css = readFileSync(fileURLToPath(new URL('./consent-frame.css', import.meta.url)), 'utf8');

describe('consent-frame.css', () => {
  it('takes the strip off every full-height frame, but never off a fixed layer', () => {
    for (const cls of ['h-dvh', 'h-screen', 'min-h-dvh', 'min-h-screen'])
      expect(css).toMatch(
        new RegExp(
          `\\.${cls}:not\\(\\.fixed\\) \\{\\n\\s+(min-)?height: calc\\(100d?vh - var\\(--lw-consent-frame, 0px\\)\\)`,
        ),
      );
  });

  it('only while the strip shows: never in an embed (quiet) or full screen', () => {
    const shows = css.match(/^html\[[^{]*\{\n\s+--lw-consent-frame/gm) ?? [];
    expect(shows.length).toBeGreaterThan(0);
    expect(css).toContain(
      "html[data-lw-consent='ask']:not([data-lw-consent-quiet]):not(:has(:fullscreen)),",
    );
    expect(css).toContain('html[data-lw-consent-open]:not(:has(:fullscreen))');
  });
});
