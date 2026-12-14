// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { availableViews, nextMondayNine, shownView, sidebarViewStore } from './sidebar-view-store';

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

// "The switch": Pages first, then For You, then Recent (owner 2026-12-11, Work Tracker 1692); Pages by default.
describe('the views and their order', () => {
  it('lists Pages, For You, Recent, each but Pages only where this session has it', () => {
    expect(availableViews({ forYou: true, recent: true })).toEqual(['pages', 'for-you', 'recent']);
    expect(availableViews({ forYou: false, recent: true })).toEqual(['pages', 'recent']);
    expect(availableViews({ forYou: true, recent: false })).toEqual(['pages', 'for-you']);
    expect(availableViews({ forYou: false, recent: false })).toEqual(['pages']);
  });

  it('opens on Pages, else the view kept here while this session has it', () => {
    const all = availableViews({ forYou: true, recent: true });
    expect(shownView(null, all)).toBe('pages');
    expect(shownView('recent', all)).toBe('recent');
    expect(shownView('for-you', ['pages', 'recent'])).toBe('pages');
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
