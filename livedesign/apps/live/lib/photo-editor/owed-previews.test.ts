// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
import {
  forgetOwedPreview,
  OWED_PREVIEWS_MAX,
  OWED_PREVIEWS_MAX_AGE_MS,
  owedPreviewsSaved,
  rememberOwedPreview,
  takeOwedPreviews,
} from './owed-previews';
import { forgetOwedPreviews, OWED_PREVIEWS_KEY } from './owed-previews-key';

// docs/specs/031-photo/photo-store.md "Previews": what is still owed as a design closes, kept in this browser.
beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const id = (v: string) => v.padStart(22, '0');
const tab = (photos: Record<string, string | undefined>, tabId = 't') =>
  ({
    id: tabId,
    photos: Object.fromEntries(
      Object.entries(photos).map(([page, preview]) => [
        page,
        { width: 4, height: 2, layers: [], ...(preview ? { preview: id(preview) } : {}) },
      ]),
    ),
  }) as Pick<Tab, 'id' | 'photos'>;
const stored = () => localStorage.getItem(OWED_PREVIEWS_KEY);

describe('owed previews', () => {
  it('are the pages whose preview is still the one out of date, or that have none', () => {
    rememberOwedPreview('d', 't', 'a', id('1'));
    rememberOwedPreview('d', 't', 'b', undefined);
    rememberOwedPreview('d', 't', 'c', id('3'));
    expect(takeOwedPreviews('d', tab({ a: '1', b: undefined, c: '4' }), ['t'])).toEqual(['a', 'b']);
    // Another design's tab of the same id owes nothing.
    expect(takeOwedPreviews('copy', tab({ a: '1' }), ['t'])).toEqual([]);
  });

  it('know each preview out of date when an edit comes before the last one was saved', () => {
    rememberOwedPreview('d', 't', 'a', id('1'));
    rememberOwedPreview('d', 't', 'a', id('2'));
    // The save that carried the second never landed, or did: owed either way.
    expect(takeOwedPreviews('d', tab({ a: '1' }), ['t'])).toEqual(['a']);
    expect(takeOwedPreviews('d', tab({ a: '2' }), ['t'])).toEqual(['a']);
    expect(takeOwedPreviews('d', tab({ a: '3' }), ['t'])).toEqual([]);
    expect(stored()).toBeNull();
  });

  it('are forgotten once a save carries the new one, not by a save of the edit alone', () => {
    rememberOwedPreview('d', 't', 'a', id('1'));
    owedPreviewsSaved('d', tab({ a: '1' }));
    expect(stored()).not.toBeNull();
    owedPreviewsSaved('d', tab({ a: '2' }, 'other'));
    expect(stored()).not.toBeNull();
    owedPreviewsSaved('d', tab({ a: '2' }));
    expect(stored()).toBeNull();
  });

  it('go with their page, and with their tab when the person sees every tab', () => {
    rememberOwedPreview('d', 't', 'gone', id('1'));
    rememberOwedPreview('d', 'x', 'a', id('1'));
    expect(takeOwedPreviews('d', tab({ a: '1' }), null)).toEqual([]);
    expect(takeOwedPreviews('d', tab({ a: '1' }, 'x'), null)).toEqual(['a']);
    takeOwedPreviews('d', tab({ a: '1' }), ['t']);
    expect(stored()).toBeNull();
  });

  it('are bounded in number and age, the newest kept', () => {
    vi.useFakeTimers();
    for (let i = 0; i <= OWED_PREVIEWS_MAX; i++) rememberOwedPreview('d', `t${i}`, 'a', id('1'));
    expect(takeOwedPreviews('d', tab({ a: '1' }, 't0'), null)).toEqual([]);
    expect(takeOwedPreviews('d', tab({ a: '1' }, 't1'), null)).toEqual(['a']);
    vi.advanceTimersByTime(OWED_PREVIEWS_MAX_AGE_MS + 1);
    expect(takeOwedPreviews('d', tab({ a: '1' }, 't1'), null)).toEqual([]);
  });

  it.each(['nonsense', '{}', '[1,null,{"design":"d"}]'])('read %s as none', (text) => {
    localStorage.setItem(OWED_PREVIEWS_KEY, text);
    expect(takeOwedPreviews('d', tab({ a: '1' }), ['t'])).toEqual([]);
    rememberOwedPreview('d', 't', 'a', id('1'));
    expect(takeOwedPreviews('d', tab({ a: '1' }), ['t'])).toEqual(['a']);
  });

  it('never fail on a full or blocked storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(() => rememberOwedPreview('d', 't', 'a', id('1'))).not.toThrow();
    expect(takeOwedPreviews('d', tab({ a: '1' }), ['t'])).toEqual([]);
  });

  it('are forgotten one by one, and all at sign-out', () => {
    rememberOwedPreview('d', 't', 'a', id('1'));
    rememberOwedPreview('d', 't', 'b', id('1'));
    forgetOwedPreview('d', 't', 'a');
    expect(takeOwedPreviews('d', tab({ a: '1', b: '1' }), ['t'])).toEqual(['b']);
    forgetOwedPreviews();
    expect(stored()).toBeNull();
  });
});
