import { describe, expect, it } from 'vitest';
import { NO_WIREFRAME_PAGES_WORDS } from '@livesites/api-schema';
import { createShape, getBuiltInTheme, type Element, type Tab } from '@livesites/design';
import { applyTabStyle, parseTabStyleRequest } from './tab-style';

const refusal = (out: object) => {
  if (!('refusal' in out)) throw new Error('expected a refusal');
  return out.refusal as { code: string; message: string; change?: number };
};

// mcp-server.md §4.9g.
describe('parseTabStyleRequest', () => {
  it('reads a theme, a finish and a font, together or alone', () => {
    for (const change of [
      { op: 'tab_style', theme: 'forest', finish: 'sketch', font: 'poppins' },
      { op: 'tab_style', theme: 'brand' },
      { op: 'tab_style', finish: 'marker' },
      { op: 'tab_style', font: 'inter' },
    ])
      expect(parseTabStyleRequest({ pages: [change] })).toEqual({ pages: [change] });
  });

  it('refuses an empty style and stray fields', () => {
    expect(refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style' }] })).message).toContain(
      'at least one',
    );
    expect(
      refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style', theme: 'forest', page: 1 }] }))
        .message,
    ).toContain('"page"');
  });

  it('refuses an unknown id, naming the ids there are', () => {
    const theme = refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style', theme: 'Forest' }] }));
    expect(theme).toMatchObject({ code: 'invalid_value', change: 0 });
    expect(theme.message).toContain('forest');
    expect(
      refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style', finish: 'glossy' }] })).message,
    ).toBe('"finish" is one of flexible, professional, sketch, marker.');
    expect(
      refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style', font: 'comic' }] })).message,
    ).toContain('inter');
  });

  it('points each wireframe page change to change_site', () => {
    for (const op of ['add', 'set', 'layout', 'move', 'duplicate', 'delete'])
      expect(
        refusal(parseTabStyleRequest({ pages: [{ op: 'tab_style', font: 'inter' }, { op }] })),
      ).toEqual({ code: 'elements_retired', message: NO_WIREFRAME_PAGES_WORDS, change: 1 });
  });

  it('refuses a body that is no list of changes', () => {
    for (const raw of [null, [], {}, { pages: [] }, { pages: Array(51).fill({}) }])
      expect(refusal(parseTabStyleRequest(raw)).code).toBe('invalid_body');
    expect(refusal(parseTabStyleRequest({ pages: ['tab_style'] })).code).toBe('invalid_value');
    expect(refusal(parseTabStyleRequest({ pages: [{ op: 'spin' }] })).code).toBe('invalid_value');
  });
});

describe('applyTabStyle', () => {
  const ocean = getBuiltInTheme('ocean', 'light');
  const forest = getBuiltInTheme('forest', 'light');
  const box = (fillColor: string) => ({ ...createShape('square', 0, 0), fillColor }) as Element;
  const themed = box(ocean.elementFill!);
  const chosen = box('#123456');
  const tabOf = (fields: Partial<Tab>): Tab => ({ id: 't', name: 'Tab', elements: [], ...fields });
  const run = (tab: Tab, changes: Parameters<typeof applyTabStyle>[1]) => {
    const out = applyTabStyle(tab, changes);
    if ('refusal' in out) throw new Error(out.refusal.message);
    return out;
  };

  it('moves a colour on the old theme, keeps a chosen one and sets the theme, finish and font', () => {
    const out = run(tabOf({ theme: 'ocean', elements: [themed, chosen] }), [
      { op: 'tab_style', theme: 'forest', finish: 'sketch', font: 'poppins' },
    ]);
    expect(out.tab).toMatchObject({ theme: 'forest', finish: 'sketch', font: 'poppins' });
    expect(out.tab.elements[0]).toMatchObject({ fillColor: forest.elementFill });
    expect(out.tab.elements[1]).toMatchObject({ fillColor: '#123456' });
    expect(out.lines).toEqual(['Restyled the tab: theme forest, finish sketch, font poppins.']);
  });

  it('keeps every element colour on a tab set to Keep as They Are', () => {
    const out = run(tabOf({ theme: 'ocean', keepElementColours: true, elements: [themed] }), [
      { op: 'tab_style', theme: 'forest' },
    ]);
    expect(out.tab.theme).toBe('forest');
    expect(out.tab.elements[0]).toBe(themed);
  });

  it('sets a finish alone without touching the colours', () => {
    const before = tabOf({ theme: 'ocean', elements: [themed] });
    const out = run(before, [{ op: 'tab_style', finish: 'marker' }]);
    expect(out.tab).toMatchObject({ theme: 'ocean', finish: 'marker' });
    expect(out.tab.elements).toBe(before.elements);
  });

  it('refuses a locked tab', () => {
    const out = applyTabStyle(tabOf({ locked: true }), [{ op: 'tab_style', theme: 'forest' }]);
    expect(refusal(out).code).toBe('tab_locked');
  });
});
