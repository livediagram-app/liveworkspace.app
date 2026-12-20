// The Live badge (docs/specs/050-connected-content/connected-content.md "On the canvas"): each source app's logo, a dot
// and Live, for either appearance.
import { describe, expect, it } from 'vitest';
import { liveBadgeCss, updatedBadgeCss } from './live-badge';

describe('the Live badge', () => {
  it('draws each source app logo with Live, never the app name as words', () => {
    const css = liveBadgeCss('light');
    expect(css).toContain("content:'Live'");
    expect(css).not.toContain('attr(data-live)');
    for (const app of ['livedocuments', 'liveknowledge', 'liveplanner', 'livedesign'])
      expect(css).toMatch(
        new RegExp(`\\[data-live="${app}"\\]::before\\{background:url\\("data:image/svg\\+xml,`),
      );
  });

  it('has its own colours in the dark appearance', () => {
    const light = liveBadgeCss('light');
    const dark = liveBadgeCss('dark');
    expect(light).toContain('#ffffff');
    expect(dark).toContain('#0f172a');
    expect(dark).not.toBe(light);
    expect(liveBadgeCss('dark')).toBe(dark);
  });

  it('says under a changed section that its source was updated since the last publish', () => {
    globalThis.CSS ??= { escape: (s: string) => s } as typeof CSS;
    expect(updatedBadgeCss('light', [])).toBe('');
    const css = updatedBadgeCss('dark', [
      { sectionId: 's_news', kind: 'articles' },
      { sectionId: 's_help', kind: 'docs' },
    ]);
    expect(css).toContain(
      `[data-live][data-section="s_news"]::after{content:'Updated in livedocuments since you published'}`,
    );
    expect(css).toContain("content:'Updated in liveknowledge since you published'");
    expect(css).toContain('text-overflow:ellipsis');
  });
});
