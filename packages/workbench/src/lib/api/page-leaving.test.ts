// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEAVING_GRACE_MS,
  reportUnlessLeaving,
  resetPageLeavingForTests,
  watchPageLeaving,
} from './page-leaving';

const leave = (type: 'beforeunload' | 'pagehide' | 'pageshow') =>
  window.dispatchEvent(new Event(type));

beforeEach(() => {
  vi.useFakeTimers();
  resetPageLeavingForTests();
  watchPageLeaving();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('a failure while the page stays', () => {
  it('is reported once the grace window has passed, not before', () => {
    const report = vi.fn();
    reportUnlessLeaving(report);
    vi.advanceTimersByTime(LEAVING_GRACE_MS - 1);
    expect(report).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('is reported when the only leave came well before it (a prompt the person cancelled)', () => {
    leave('beforeunload');
    vi.advanceTimersByTime(LEAVING_GRACE_MS + 1);
    const report = vi.fn();
    reportUnlessLeaving(report);
    vi.advanceTimersByTime(LEAVING_GRACE_MS);
    expect(report).toHaveBeenCalledTimes(1);
  });
});

describe('a failure as the page leaves', () => {
  it('is dropped when the leave follows it within the window', () => {
    const report = vi.fn();
    reportUnlessLeaving(report);
    vi.advanceTimersByTime(LEAVING_GRACE_MS / 2);
    leave('beforeunload');
    vi.advanceTimersByTime(LEAVING_GRACE_MS);
    expect(report).not.toHaveBeenCalled();
  });

  it('is dropped when the leave came just before it', () => {
    leave('beforeunload');
    vi.advanceTimersByTime(LEAVING_GRACE_MS / 2);
    const report = vi.fn();
    reportUnlessLeaving(report);
    vi.advanceTimersByTime(LEAVING_GRACE_MS);
    expect(report).not.toHaveBeenCalled();
  });

  it('is dropped at once once the page is hidden for good', () => {
    leave('pagehide');
    vi.advanceTimersByTime(LEAVING_GRACE_MS * 5);
    const report = vi.fn();
    reportUnlessLeaving(report);
    vi.runAllTimers();
    expect(report).not.toHaveBeenCalled();
  });

  it('stays dropped after a back/forward cache restore, and later failures report again', () => {
    const cut = vi.fn();
    reportUnlessLeaving(cut);
    leave('pagehide');
    leave('pageshow');
    vi.advanceTimersByTime(LEAVING_GRACE_MS);
    expect(cut).not.toHaveBeenCalled();
    vi.advanceTimersByTime(LEAVING_GRACE_MS * 2);
    const later = vi.fn();
    reportUnlessLeaving(later);
    vi.advanceTimersByTime(LEAVING_GRACE_MS);
    expect(later).toHaveBeenCalledTimes(1);
  });
});

describe('outside the browser', () => {
  it('reports at once', () => {
    vi.stubGlobal('window', undefined);
    const report = vi.fn();
    reportUnlessLeaving(report);
    watchPageLeaving();
    vi.unstubAllGlobals();
    expect(report).toHaveBeenCalledTimes(1);
  });
});
