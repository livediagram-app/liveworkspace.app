import { describe, expect, it } from 'vitest';
import type { BuildSummary } from '@livesites/api-schema/publish';
import { liveStatus } from './publish-testing';
import {
  changesWords,
  checkedWords,
  finishName,
  formatBytes,
  formatMs,
  historyWords,
  overviewWords,
  pillDescription,
  recordLine,
  releaseWords,
  statusTone,
  tidyHostname,
  tidyName,
} from './publish-words';

describe('where the site stands', () => {
  it('is one tone for the corner button and the panel’s chip', () => {
    expect(statusTone(liveStatus())).toBe('pending');
    expect(statusTone(liveStatus({ changes: 0 }))).toBe('live');
    expect(statusTone(liveStatus({ state: 'never', changes: null }))).toBe('idle');
    expect(statusTone(liveStatus({ state: 'unpublished' }))).toBe('idle');
    expect(statusTone(liveStatus({ state: 'suspended' }))).toBe('warning');
    expect(statusTone(liveStatus({ state: 'taken-down' }))).toBe('error');
    expect(statusTone(null)).toBe('idle');
    for (const state of ['never', 'unpublished', 'suspended', 'taken-down', 'live'] as const)
      for (const changes of [0, 3]) {
        const status = liveStatus({ state, changes });
        expect(overviewWords(status, Date.now(), false).tone).toBe(statusTone(status));
      }
  });
});

describe('an unpublished site', () => {
  it('says its address is kept, and once it is released that it was', () => {
    const line = (over: object) =>
      overviewWords(liveStatus({ state: 'unpublished', ...over }), Date.now(), false).line;
    expect(line({})).toBe('Off the web. Its address is kept for 30 days.');
    expect(line({ address: null })).toBe('Off the web. Its address was released after 30 days.');
  });

  it('stops promising 30 days once they are up, though nothing has released the address yet', () => {
    const day = 24 * 60 * 60 * 1000;
    const unpublishedAt = Date.parse('2026-12-01T10:00:00Z');
    const status = liveStatus({
      state: 'unpublished',
      addressReleasesAt: unpublishedAt + 30 * day,
    });
    const at = (days: number) => overviewWords(status, unpublishedAt + days * day, false).line;
    expect(at(29)).toBe('Off the web. Its address is kept for 30 days.');
    expect(at(31)).toBe(
      'Off the web. Its address is still yours until it is released, and publishing again uses it.',
    );
  });
});

describe('numbers', () => {
  it('words sizes and times', () => {
    expect(formatBytes(900)).toBe('900 bytes');
    expect(formatBytes(412_000)).toBe('412 KB');
    expect(formatBytes(1_800_000)).toBe('1.8 MB');
    expect(formatBytes(24_000_000)).toBe('24 MB');
    expect(formatMs(64)).toBe('64 ms');
    expect(formatMs(900)).toBe('900 ms');
    expect(formatMs(1240)).toBe('1.2 s');
    expect(changesWords(2)).toBe('2 changes');
  });
});

describe('the pill', () => {
  it('describes what it does next', () => {
    expect(pillDescription(null)).toMatch(/free address/);
    expect(pillDescription(liveStatus())).toMatch(/^3 changes not published\./);
    expect(pillDescription(liveStatus())).toMatch(/put them live\.$/);
    expect(pillDescription(liveStatus({ changes: 1 }))).toBe(
      '1 change not published. Publish to put it live.',
    );
    expect(pillDescription(liveStatus({ changes: 0 }))).toMatch(/^Live, up to date\./);
    expect(pillDescription(liveStatus({ state: 'never', changes: null }))).toMatch(
      /^Not published yet\./,
    );
  });
});

describe('typed names', () => {
  it('tidies an address as typed', () => {
    expect(tidyName('Harbour & Hearth')).toBe('harbour-hearth');
    expect(tidyName('-lead')).toBe('lead');
    expect(tidyName('a--b')).toBe('a-b');
    expect(tidyName('x'.repeat(80))).toHaveLength(63);
  });
  it('drops punctuation at the ends but keeps a separator being typed', () => {
    expect(tidyName('Bistro!')).toBe('bistro');
    expect(tidyName('!!Hi there?!')).toBe('hi-there');
    expect(tidyName("Joe's")).toBe('joe-s');
    expect(tidyName('my-')).toBe('my-');
    expect(tidyName('my ')).toBe('my-');
    expect(tidyName('rose & ')).toBe('rose-');
    expect(tidyName('-')).toBe('');
    expect(finishName('my-')).toBe('my');
    expect(finishName('Bistro!')).toBe('bistro');
  });
  it('cuts a domain down to its hostname', () => {
    expect(tidyHostname(' https://www.Example.com/menu?x=1 ')).toBe('www.example.com');
    expect(tidyHostname('shop.example.co.uk.')).toBe('shop.example.co.uk');
  });
});

describe('records and history', () => {
  it('copies a record as one line', () => {
    expect(recordLine({ type: 'CNAME', name: 'www', value: 'sites.livesites.app' })).toBe(
      'CNAME www sites.livesites.app',
    );
  });
  it('says when a domain was checked', () => {
    expect(checkedWords(null, 0)).toBe('');
    expect(checkedWords(0, 120_000)).toBe('checked 2 mins ago');
  });
  it('says how long a domain that never connected has left', () => {
    const DAY = 24 * 60 * 60 * 1000;
    expect(releaseWords(null, 0)).toBe('');
    expect(releaseWords(7 * DAY, 0)).toBe('7 days left to connect it, then it’s released.');
    expect(releaseWords(7 * DAY, 6 * DAY + 1)).toBe(
      '1 day left to connect it, then it’s released.',
    );
    expect(releaseWords(7 * DAY, 7 * DAY)).toBe('Released at the next check.');
  });
  it('words a history row', () => {
    const build: BuildSummary = {
      id: 'b1',
      at: 0,
      by: 'Thomas',
      kind: 'publish',
      ofBuild: null,
      pages: 7,
      bytes: 54_000,
      kept: true,
      speed: [],
    };
    expect(historyWords(build)).toBe('Published by Thomas · 7 pages · 54 KB');
    // A rollback names the publish it went back to, and carries no weight of its own.
    const at = new Date(2026, 11, 14, 10, 42).getTime();
    const target = { ...build, id: 'b1', at };
    const back = { ...build, id: 'b2', kind: 'rollback' as const, ofBuild: 'b1' };
    expect(historyWords(back, [back, target])).toBe('Rolled back to 14 December, 10:42 by Thomas');
    expect(historyWords({ ...back, by: null }, [])).toBe('Rolled back');
  });
});
