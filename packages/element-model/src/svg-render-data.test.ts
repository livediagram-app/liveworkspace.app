import { describe, expect, it } from 'vitest';
import { svgProgressBar, svgProgressRing } from './svg-render-data';

// livedocuments' docs/specs/009-elements/progress.md "Hide the percentage" (Work Tracker 1733): the export draws a bar
// or a ring with no percentage when the element hides it, as the canvas does.
const bar = (o: Record<string, unknown> = {}) =>
  ({
    id: 'b',
    type: 'shape',
    shape: 'progress-bar',
    x: 0,
    y: 0,
    width: 300,
    height: 30,
    progress: 64,
    ...o,
  }) as never;

describe('progress percentage', () => {
  it('draws the bar’s percentage by default, and none when hidden, the fill kept', () => {
    expect(svgProgressBar(bar(), '#1d4ed8', '#e2e8f0', '#111111')).toContain('64%');
    const hidden = svgProgressBar(bar({ progressHidePercent: true }), '#1d4ed8', '#e2e8f0', '#111');
    expect(hidden).not.toContain('%</text>');
    expect(hidden).toContain('fill="#1d4ed8"');
  });

  it('draws a ring with no percentage when hidden', () => {
    const ring = bar({ shape: 'progress-ring', width: 120, height: 120 });
    expect(svgProgressRing(ring, '#1d4ed8', '#e2e8f0', '#111')).toContain('64%');
    const hidden = bar({
      shape: 'progress-ring',
      width: 120,
      height: 120,
      progressHidePercent: true,
    });
    expect(svgProgressRing(hidden, '#1d4ed8', '#e2e8f0', '#111')).not.toContain('%</text>');
  });
});
