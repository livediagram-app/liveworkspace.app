// The item controls' pure parts (docs/specs/004-interface-design/site-editor.md "Items in a section"): which item a
// selection is in, where the controls go, where a drag lands, and Escape stepping from a part to its item.
import { describe, expect, it } from 'vitest';
import { defaultSiteTheme, sectionRoot, type Site, type SiteNode } from '@livesites/design/site';
import { buildSection, groupItems } from '@livesites/templates/site';
import { escapeTarget, selectedItem } from './selected-item';
import { caretBox, dropSlot, flowOf, handlePoints, toolbarPoint } from './item-geometry';
import type { Box } from '../frame-geometry';
import { escapeStep } from '../site-keys';

function siteWith(variantId: string): Site {
  return {
    v: 1,
    settings: { name: 'Fieldwork' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [{ ...buildSection(variantId), pageId: 'p1' }],
  };
}

const box = (left: number, top: number, width = 100, height = 100): Box => ({
  left,
  top,
  width,
  height,
});

describe('selectedItem', () => {
  const site = siteWith('pricing.cards');
  const section = site.sections[0]!;
  const items = groupItems(sectionRoot(site, section), 'items');
  const second = items[1]!;
  const part = (second.children ?? [])[0] as SiteNode;

  it('answers the item a part is in, its place, its group’s room and its noun', () => {
    const got = selectedItem(site, { sectionId: section.id, nodeId: part.id })!;
    expect(got.id).toBe(second.id);
    expect(got.index).toBe(1);
    expect(got.ids).toEqual(items.map((n) => n.id));
    expect(got.limits).toEqual({ min: 1, max: 4 });
    expect(got.noun).toEqual(['plan', 'plans']);
    expect(got.whole).toBe(false);
    expect(selectedItem(site, { sectionId: section.id, nodeId: second.id })!.whole).toBe(true);
  });

  it('answers a plan’s feature, or its words, as a feature of that plan', () => {
    const rows = groupItems(second, 'points');
    const words = (rows[1]!.children ?? []).find((n) => n.name === 'Item Point')!;
    const got = selectedItem(site, { sectionId: section.id, nodeId: words.id })!;
    expect(got).toMatchObject({ group: 'points', id: rows[1]!.id, index: 1, scope: second.id });
    expect(got.ids).toEqual(rows.map((n) => n.id));
    expect(got.noun).toEqual(['feature', 'features']);
    expect(got.whole).toBe(false);
    expect(selectedItem(site, { sectionId: section.id, nodeId: rows[1]!.id })!.whole).toBe(true);
  });

  it('answers nothing for a section, a heading outside the items, or no site', () => {
    expect(selectedItem(site, { sectionId: section.id })).toBeNull();
    expect(selectedItem(site, { sectionId: section.id, nodeId: section.root.id })).toBeNull();
    expect(selectedItem(null, { sectionId: section.id, nodeId: part.id })).toBeNull();
  });
});

describe('item geometry', () => {
  it('reads a row from a neighbour on the same line, else a column', () => {
    expect(flowOf(box(0, 0), box(120, 10), 'column')).toBe('row');
    expect(flowOf(box(0, 0), box(0, 120), 'row')).toBe('column');
    expect(flowOf(box(0, 0), null, 'row')).toBe('row');
  });

  it('puts the + handles on the side edges in a row, the top and bottom near the right in a column', () => {
    expect(handlePoints(box(10, 20), 'row', 24)).toEqual({
      before: { x: 10, y: 70 },
      after: { x: 110, y: 70 },
    });
    // A line of words keeps them a little more than the inset apart, round its middle.
    expect(handlePoints(box(0, 100, 400, 10), 'column', 24)).toEqual({
      before: { x: 376, y: 90 },
      after: { x: 376, y: 120 },
    });
    expect(handlePoints(box(0, 0, 400, 100), 'column', 24)).toEqual({
      before: { x: 376, y: 0 },
      after: { x: 376, y: 100 },
    });
  });

  it('sets the toolbar above the item, below it when there is no room, and inside the frame', () => {
    const size = { width: 200, height: 40 };
    expect(toolbarPoint(box(50, 100), size, 8, 1000, 0)).toEqual({ top: 52, left: 50 });
    expect(toolbarPoint(box(50, 20), size, 8, 1000, 0)).toEqual({ top: 128, left: 50 });
    expect(toolbarPoint(box(900, 100), size, 8, 1000, 0).left).toBe(800);
  });

  it('keeps the toolbar off the page’s words: below when above covers a heading, else the place covering less', () => {
    const size = { width: 200, height: 40 };
    const item = box(50, 100);
    const heading = box(50, 40, 300, 50);
    // Above would cover the heading over the item, below covers nothing: below.
    expect(toolbarPoint(item, size, 8, 1000, 0, [heading])).toEqual({ top: 208, left: 50 });
    // Both cover something: the one covering less, above on a tie.
    const buttons = box(50, 210, 300, 10);
    expect(toolbarPoint(item, size, 8, 1000, 0, [heading, buttons]).top).toBe(208);
    const tall = box(50, 210, 300, 60);
    expect(toolbarPoint(item, size, 8, 1000, 0, [heading, tall]).top).toBe(52);
    expect(
      toolbarPoint(item, size, 8, 1000, 0, [box(50, 52, 10, 10), box(50, 208, 10, 10)]).top,
    ).toBe(52);
  });

  it('lands a drag beside the nearest item, on the side of its centre the pointer is on', () => {
    const row = [box(0, 0), box(120, 0), box(240, 0)];
    expect(dropSlot(row, { x: 130, y: 50 }, 'row')).toEqual({ index: 1, side: 'before' });
    expect(dropSlot(row, { x: 330, y: 50 }, 'row')).toEqual({ index: 2, side: 'after' });
    expect(dropSlot([], { x: 0, y: 0 }, 'row')).toBeNull();
    expect(caretBox(box(120, 0), 'before', 'row', 4)).toEqual({
      top: 0,
      left: 118,
      width: 4,
      height: 100,
    });
    expect(caretBox(box(0, 120), 'after', 'column', 4)).toEqual({
      top: 218,
      left: 0,
      width: 100,
      height: 4,
    });
  });
});

describe('Escape from a part of an item', () => {
  const none = { connectFor: null, compare: null };
  it('steps from a plan’s feature to its plan, and from the plan to the section', () => {
    const site = siteWith('pricing.cards');
    const section = site.sections[0]!;
    const plan = groupItems(sectionRoot(site, section), 'items')[1]!;
    const feature = groupItems(plan, 'points')[0]!;
    const at = (nodeId: string) =>
      escapeTarget(selectedItem(site, { sectionId: section.id, nodeId }));
    expect(at(feature.id)).toBe(plan.id);
    expect(at(plan.id)).toBe(plan.id);
    expect(escapeTarget(null)).toBeNull();
  });

  it('selects the item first, then the section', () => {
    const itemOf = () => 'item1';
    expect(
      escapeStep({ ...none, selection: { sectionId: 's1', nodeId: 'title1' } }, itemOf),
    ).toEqual({
      selection: { sectionId: 's1', nodeId: 'item1' },
    });
    expect(
      escapeStep({ ...none, selection: { sectionId: 's1', nodeId: 'item1' } }, itemOf),
    ).toEqual({
      selection: { sectionId: 's1' },
    });
  });
});
