// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { nextMondayNine, sidebarViewStore } from './sidebar-view-store';

// docs/specs/030-knowledgebase/sidebar-views.md: Snooze until next Monday at 09:00; what this browser keeps.
const local = (y: number, m: number, d: number, h: number) => new Date(y, m, d, h).getTime();

describe('nextMondayNine', () => {
  it('is the coming Monday at nine, and a Monday before nine is today', () => {
    expect(nextMondayNine(local(2026, 11, 9, 15))).toBe(local(2026, 11, 14, 9)); // Wed → Mon 14
    expect(nextMondayNine(local(2026, 11, 13, 22))).toBe(local(2026, 11, 14, 9)); // Sun → next day
    expect(nextMondayNine(local(2026, 11, 14, 8))).toBe(local(2026, 11, 14, 9)); // Mon 8:00 → today
    expect(nextMondayNine(local(2026, 11, 14, 10))).toBe(local(2026, 11, 21, 9)); // Mon 10:00 → a week on
  });
});

describe('sidebarViewStore', () => {
  beforeEach(() => {
    localStorage.clear();
    sidebarViewStore.reset();
  });

  it('keeps the view, folds and snoozes per knowledgebase, across a reload', () => {
    expect(sidebarViewStore.get('kb').view).toBeNull();
    expect(sidebarViewStore.get('kb').folded).toEqual(['watching']);
    sidebarViewStore.setView('kb', 'for-you');
    sidebarViewStore.setFolded('kb', 'watching', false);
    sidebarViewStore.snooze('kb', 'due:a:1', Date.now() + 60_000);
    sidebarViewStore.snooze('kb', 'due:b:1', Date.now() + 60_000);
    sidebarViewStore.unsnooze('kb', 'due:b:1');
    sidebarViewStore.setPagesFilter('kb', 'due');
    sidebarViewStore.reset();
    const kept = sidebarViewStore.get('kb');
    expect(kept.view).toBe('for-you');
    expect(kept.folded).toEqual([]);
    expect(Object.keys(kept.snoozed)).toEqual(['due:a:1']);
    // The quick filter is the session's alone.
    expect(kept.pagesFilter).toBe('all');
    expect(sidebarViewStore.get('other').view).toBeNull();
  });
});
