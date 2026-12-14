import { describe, expect, it } from 'vitest';
import { COVER_GRADIENT_IDS, type Tab, tabToJsonText } from '@liveknowledge/document';
import { parseImportedTab } from './import-tab';
import { mergeImportedTab } from './import-merge';

// The whole journey a tab takes when someone mails it to a colleague: export to JSON, then import into a
// fresh tab.
describe('export -> import round trip', () => {
  const board = (): Tab =>
    ({
      id: 'src',
      name: 'Roadmap',
      layers: [{ id: 'layer:cards', name: 'Cards' }],
      elements: [
        {
          id: 'n1',
          type: 'sticky',
          x: 0,
          y: 0,
          width: 200,
          height: 200,
          label: 'Ship it',
          layerId: 'layer:cards',
        },
      ],
    }) as unknown as Tab;

  const plainTab = (): Tab => ({ id: 'dest', name: 'Tab 1', elements: [] });

  it('keeps the layer the notes are filed on, so their layerId resolves', () => {
    const parsed = parseImportedTab(tabToJsonText(board()));
    if (!parsed.ok) throw new Error('parse failed');
    const merged = mergeImportedTab(plainTab(), parsed.tab);
    const layerIds = (merged.layers ?? []).map((l) => l.id);
    for (const el of merged.elements) {
      if (el.layerId) expect(layerIds).toContain(el.layerId);
    }
  });

  it('keeps the tab’s page arrangement and its Custom and tag colours', () => {
    const styled = {
      ...board(),
      pageArrangement: 'stack',
      customColours: ['#abcdef'],
      tagColours: [{ tag: 'urgent', color: '#ff0000' }],
    } as unknown as Tab;
    const parsed = parseImportedTab(tabToJsonText(styled));
    if (!parsed.ok) throw new Error('parse failed');
    const merged = mergeImportedTab(plainTab(), parsed.tab);
    for (const key of ['pageArrangement', 'customColours', 'tagColours'] as const)
      expect(merged[key], key).toEqual(styled[key]);
  });

  it('keeps the page’s icon, cover and labels, which the export carries', () => {
    const page = {
      ...board(),
      icon: { emoji: '🚀' },
      cover: { gradient: COVER_GRADIENT_IDS[0] },
      labels: ['engineering', 'q3'],
    } as unknown as Tab;
    const parsed = parseImportedTab(tabToJsonText(page));
    if (!parsed.ok) throw new Error('parse failed');
    const merged = mergeImportedTab(plainTab(), parsed.tab);
    for (const key of ['icon', 'cover', 'labels'] as const)
      expect(merged[key], key).toEqual(page[key]);
  });

  it('keeps the receiving page’s icon, cover and labels when the file has none', () => {
    const receiving = {
      ...plainTab(),
      icon: { emoji: '📘' },
      cover: { gradient: COVER_GRADIENT_IDS[1] },
      labels: ['team'],
    } as unknown as Tab;
    const parsed = parseImportedTab(tabToJsonText(board()));
    if (!parsed.ok) throw new Error('parse failed');
    const merged = mergeImportedTab(receiving, parsed.tab);
    for (const key of ['icon', 'cover', 'labels'] as const)
      expect(merged[key], key).toEqual(receiving[key]);
  });
});
