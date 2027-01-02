import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LANDING_SECTIONS, sectionHighlights } from '@/lib/landing-content';
import { StoryBeat } from './StoryBeat';

describe('landing page on a touch screen', () => {
  it("stacks each story beat's highlights as 44px rows with no gap", () => {
    const section = LANDING_SECTIONS[0]!;
    const html = renderToStaticMarkup(<StoryBeat section={section} index={0} />);
    const list = html.match(/<ul [^>]*aria-label="[^"]+ highlights"[^>]*>/)?.[0] ?? '';
    expect(list).toMatch(/\bpointer-coarse:gap-y-0\b/);
    const rows = [...html.matchAll(/<a [^>]*class="(group flex items-start[^"]*)"/g)].map(
      (m) => m[1]!,
    );
    expect(rows).toHaveLength(sectionHighlights(section).length);
    for (const c of rows) expect(c).toMatch(/\bpointer-coarse:py-3\b/);
  });
});
