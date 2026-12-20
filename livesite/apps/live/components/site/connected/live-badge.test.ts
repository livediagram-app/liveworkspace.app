// The Live badge (docs/specs/050-connected-content/connected-content.md "On the canvas"): each source app's logo, a dot
// and Live, for either appearance.
import { describe, expect, it } from 'vitest';
import { liveBadgeCss } from './live-badge';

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
});
