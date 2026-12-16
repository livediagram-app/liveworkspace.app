// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { availableViews, isSidebarView, shownView, sidebarViewStore } from './sidebar-view-store';

// docs/specs/030-knowledgebase/sidebar-views.md "The switch": Pages, then Recent (owner 2026-12-11, Work Tracker
// 1692); no For You (owner 2026-12-16, Work Tracker 1893); Pages by default.
describe('the views and their order', () => {
  it('lists Pages, then Recent only where this session has it', () => {
    expect(availableViews({ recent: true })).toEqual(['pages', 'recent']);
    expect(availableViews({ recent: false })).toEqual(['pages']);
  });

  it('opens on Pages, else the view kept here while this session has it', () => {
    const all = availableViews({ recent: true });
    expect(shownView(null, all)).toBe('pages');
    expect(shownView('recent', all)).toBe('recent');
    expect(shownView('recent', ['pages'])).toBe('pages');
  });

  it('knows no For You', () => {
    expect(isSidebarView('for-you')).toBe(false);
    expect(isSidebarView('pages')).toBe(true);
  });
});

describe('sidebarViewStore', () => {
  beforeEach(() => {
    localStorage.clear();
    sidebarViewStore.reset();
  });

  it('keeps the view per knowledgebase across a reload, never the filters', () => {
    expect(sidebarViewStore.get('kb').view).toBeNull();
    sidebarViewStore.setView('kb', 'recent');
    sidebarViewStore.setPagesFilter('kb', 'due');
    sidebarViewStore.reset();
    const kept = sidebarViewStore.get('kb');
    expect(kept.view).toBe('recent');
    // The quick filter is the session's alone.
    expect(kept.pagesFilter).toBe('all');
    expect(sidebarViewStore.get('other').view).toBeNull();
  });

  it('reads a For You kept before it was removed as no view, so Pages shows, and drops its folds on the next write', () => {
    const key = 'liveknowledge:sidebar-views:kb';
    localStorage.setItem(
      key,
      JSON.stringify({
        view: 'for-you',
        folded: ['watching'],
        snoozed: { 'due:a:1': 1 },
        watchSeenAt: 5,
      }),
    );
    expect(sidebarViewStore.get('kb').view).toBeNull();
    expect(shownView(sidebarViewStore.get('kb').view, ['pages', 'recent'])).toBe('pages');
    sidebarViewStore.setView('kb', 'recent');
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ view: 'recent' });
  });

  it('reads a kept value it cannot parse as no view', () => {
    localStorage.setItem('liveknowledge:sidebar-views:kb', '{not json');
    expect(sidebarViewStore.get('kb').view).toBeNull();
  });
});
