// @vitest-environment jsdom

// Opening a page at an open comment's thread or its approval (docs/specs/030-knowledgebase/insights.md "The cards",
// Work Tracker 1701): the part is looked for once the page shows, never the last page's, and given up after 4 s.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APPROVAL_PILL_SELECTOR,
  pageThreadSelector,
  pressPagePart,
  showPagePart,
  whenPagePart,
} from './go-to-page-part';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('whenPagePart', () => {
  it('waits for the page to show and the part to draw, then acts once', () => {
    let showing = false;
    const act = vi.fn();
    whenPagePart(pageThreadSelector('t"1'), () => showing, act);
    // The last page's thread of the same id is not this one's: the page is not showing yet.
    document.body.innerHTML = "<article data-page-thread-id='t\"1'></article>";
    vi.advanceTimersByTime(200);
    expect(act).not.toHaveBeenCalled();
    showing = true;
    vi.advanceTimersByTime(50);
    expect(act).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('gives up quietly after 4 s', () => {
    const act = vi.fn();
    whenPagePart(APPROVAL_PILL_SELECTOR, () => true, act);
    vi.advanceTimersByTime(5000);
    document.body.innerHTML = '<button data-approval-pill="pending"></button>';
    vi.advanceTimersByTime(1000);
    expect(act).not.toHaveBeenCalled();
  });

  it('brings a thread into view and focuses it, and presses the approval pill', () => {
    document.body.innerHTML =
      '<article tabindex="-1" data-page-thread-id="t"></article><button data-approval-pill="pending"></button>';
    const thread = document.querySelector<HTMLElement>(pageThreadSelector('t'))!;
    thread.scrollIntoView = vi.fn();
    showPagePart(thread);
    expect(thread.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center' }),
    );
    expect(document.activeElement).toBe(thread);
    const pill = document.querySelector<HTMLElement>(APPROVAL_PILL_SELECTOR)!;
    const pressed = vi.fn();
    pill.addEventListener('click', pressed);
    pressPagePart(pill);
    expect(pressed).toHaveBeenCalled();
  });
});
