import { describe, expect, it } from 'vitest';
import { fixes } from './pages-fixes';

// The fix each livedocuments and liveknowledge finding ends with, as edit operations in the line form.
describe('pages fixes', () => {
  it('writes each fix as its edit operations', () => {
    expect(fixes.boxOverlap('a', 'b')).toBe('move b right-of:a');
    expect(fixes.arrowDangling('x')).toBe('rm x');
    expect(fixes.labelCollision('x', 12)).toBe('set x label="<at most 12 characters>"');
    expect(fixes.labelStruck('x', 0.25)).toBe('set x labelOffset={"t":0.25,"offset":0}');
    expect(fixes.cardTextCut('a', 240)).toBe('set a width=240');
    expect(fixes.textOverflow('a', 80)).toBe('set a height=80');
    expect(fixes.textOverflowWidth('a', 300)).toBe('set a width=300');
    expect(fixes.textOverlap('a', 'b')).toBe('move b below:a');
    expect(fixes.textOverlap('a', 'b', 48)).toBe('move b below:a gap:48');
    expect(fixes.nodeIsolated('a')).toBe('connect <ref> -> a');
    expect(fixes.duplicateLabel('b')).toBe('set b label="<text>"');
    expect(fixes.flowBackwards('x', 'a', 'b')).toBe('rewire x from=b to=a');
  });

  it('suggests a line style that clears the box, else moving the box', () => {
    const move = { box: 'b', by: { dx: 40, dy: -20 } };
    expect(fixes.arrowBehindBox('x', 'elbow', move)).toBe('set x line=elbow');
    expect(fixes.arrowBehindBox('x', null, move)).toBe('move b by=40,-20');
  });

  it('reroutes a crossed arrow on a tab with stacks, else lays out the shapes', () => {
    expect(fixes.edgeCrossings({ arrow: 'x', style: 'curved' })).toBe('set x line=curved');
    expect(fixes.edgeCrossings({ arrow: 'x', style: null })).toBe(
      'move a box so x crosses fewer lines',
    );
    expect(fixes.edgeCrossings(null)).toBe('layout type:shape');
  });

  it('shrinks an overflowing label, else asks for shorter text', () => {
    expect(fixes.labelOverflow('a', true)).toBe('set a text=sm');
    expect(fixes.labelOverflow('a', false)).toBe('set a label="<shorter text>"');
  });
});
