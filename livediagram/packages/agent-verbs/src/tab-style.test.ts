import { describe, expect, it } from 'vitest';
import { restyledLine, restyleIssue, styleGiven, targetTabs, withLook } from './tab-style';

// style_document and `tab style` (docs/specs/015-api/mcp-server.md §4.9f): checked before the first write.
const TABS = [
  { id: 't1', name: 'Flow' },
  { id: 't2', name: 'Detail' },
  { id: 't3', name: 'Linked', connection: { kind: 'document', id: 'x' } },
  { id: 't4', name: '', outOfScope: true as const },
];
const byName = (tabs: readonly (typeof TABS)[number][], name: string) =>
  tabs.find((t) => t.name === name);

describe('restyleIssue and styleGiven', () => {
  it('asks for something, and names what each field takes', () => {
    expect(restyleIssue({})).toBe('Give at least one of "theme", "finish", "font" or "style".');
    expect(restyleIssue({ style: 'nope' })).toMatch(
      /^Unknown style "nope"\. Valid styles: .*"auto"\.$/,
    );
    expect(restyleIssue({ finish: 'glossy' })).toMatch(
      /^Unknown finish "glossy"\. Valid finishes: /,
    );
    expect(restyleIssue({ theme: 'forest', style: 'auto' })).toBeNull();
    expect(styleGiven({ font: 'inter', style: 'auto' })).toEqual({ font: 'inter' });
    expect(styleGiven({ theme: 'forest', finish: 'sketch' })).toEqual({
      theme: 'forest',
      finish: 'sketch',
    });
  });
});

describe('targetTabs and restyledLine', () => {
  it('finds a tab with the picker, and every own tab without one', () => {
    expect(targetTabs(TABS, 'Detail', byName)).toEqual([TABS[1]]);
    expect(targetTabs(TABS, 'Gone', byName)).toBe(
      'No tab "Gone" in this document. Tabs: Flow (t1), Detail (t2), Linked (t3),  (t4).',
    );
    expect(targetTabs(TABS, undefined, byName)).toEqual([TABS[0], TABS[1]]);
    expect(targetTabs([TABS[2]!], undefined, byName)).toBe('That document has no tabs to restyle.');
  });

  it('says each field given, in order', () => {
    expect(restyledLine('Flow', { font: 'inter', theme: 'forest' })).toBe(
      'Restyled tab "Flow": theme forest, font inter.',
    );
  });
});

describe('withLook', () => {
  it('leaves a hand-drawn look’s font to its finish, and keeps a font given', async () => {
    const none = async () => [];
    expect(await withLook({}, 'workshop', none, 'Retro')).toEqual({
      theme: 'sand',
      finish: 'marker',
    });
    expect(await withLook({ font: 'caveat' }, 'workshop', none, 'Retro')).toEqual({
      theme: 'sand',
      finish: 'marker',
      font: 'caveat',
    });
    expect(await withLook({}, 'architecture', none, 'Stack')).toEqual({
      theme: 'steel',
      finish: 'professional',
      font: 'inter',
    });
  });

  it("reads the tab's elements for auto", async () => {
    const stickies = Array.from({ length: 3 }, (_, i) => ({ id: `s${i}`, type: 'sticky' }));
    expect(await withLook({ theme: 'forest' }, 'auto', async () => stickies, 'Ideas')).toEqual({
      theme: 'forest',
      finish: 'marker',
    });
  });
});
