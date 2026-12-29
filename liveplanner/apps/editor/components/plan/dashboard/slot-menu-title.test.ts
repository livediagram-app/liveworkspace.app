import { describe, expect, it } from 'vitest';
import type { DashboardContent, Element } from '@liveplanner/project';
import { SLOT_MENU_FALLBACK, slotMenuTitle } from './slot-menu-title';

// docs/specs/026-plan/plan-tabs.md "The slot's menu": the header names the slot.
const tabs = [{ id: 't', name: 'Launch' }];
const title = (content: DashboardContent, element?: Element) =>
  slotMenuTitle(content, element, tabs);

describe('slotMenuTitle', () => {
  it("prefers the slot's own name", () => {
    expect(title({ type: 'element', elementId: 'e', name: 'Burn-up' })).toBe('Burn-up');
  });

  it('names a tab slot after its tab, or Tab when the tab is gone', () => {
    expect(title({ type: 'tab', tabId: 't' })).toBe('Launch');
    expect(title({ type: 'tab', tabId: 'gone' })).toBe('Tab');
  });

  it('names a utility by its own title, or by its kind when it has none', () => {
    expect(title({ type: 'note', title: ' Plan ', text: '' })).toBe('Plan');
    expect(title({ type: 'note', title: '', text: '' })).toBe('Note');
    expect(title({ type: 'key-date', title: '', date: '2026-12-29' })).toBe('Key Date');
  });

  it('names an embed by its file, else Embed File', () => {
    expect(title({ type: 'embed', liveName: 'Roadmap' })).toBe('Roadmap');
    expect(title({ type: 'embed' })).toBe('Embed File');
  });

  it('names a board or sheet element by its shape, and anything else Slot', () => {
    const board = { id: 'e', type: 'shape', shape: 'plan-board' } as unknown as Element;
    expect(title({ type: 'element', elementId: 'e' }, board)).toBe('Board');
    expect(title({ type: 'element', elementId: 'e' })).toBe(SLOT_MENU_FALLBACK);
  });
});
