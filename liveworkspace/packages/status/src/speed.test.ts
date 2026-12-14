import { describe, expect, it } from 'vitest';
import {
  recentSpeed,
  rollUpSpeed,
  type ServiceSpeed,
  SPEED_MIN_RECENT_CHECKS,
  SPEED_MIN_USUAL_DAYS,
  speedLevel,
  type SpeedWindow,
  usualSpeed,
} from './speed';

// liveworkspace/docs/specs/009-status/status.md "Performance".

const day = (p50: number | null, answered = 24) => ({ answered, p50 });

describe('recentSpeed', () => {
  it('weights each day’s median by its answered checks', () => {
    // A full day at 100 ms and a part day (6 checks) at 600 ms: 200 ms, not the plain mean of 350.
    expect(recentSpeed([day(100), day(600, 6)])).toBe(200);
  });

  it('is null under the minimum answered checks, and skips days without a median', () => {
    expect(recentSpeed([])).toBeNull();
    expect(recentSpeed([day(100, SPEED_MIN_RECENT_CHECKS - 1)])).toBeNull();
    expect(recentSpeed([day(100, SPEED_MIN_RECENT_CHECKS)])).toBe(100);
    expect(recentSpeed([day(null, 100), day(100, 10), day(500, 0)])).toBeNull();
  });

  it('barely moves for one slow hour: the day’s median carries it', () => {
    // One slow hour leaves a day's median where it was; a slow day is a third of three.
    expect(recentSpeed([day(120), day(120), day(121)])).toBe(120);
  });
});

describe('usualSpeed', () => {
  it('is the median of the days’ medians, so a bad week can’t drag it', () => {
    const days = [
      ...Array.from({ length: 21 }, () => day(100)),
      ...Array.from({ length: 7 }, () => day(900)),
    ];
    expect(usualSpeed(days)).toBe(100);
    expect(
      usualSpeed([day(100), day(200), day(300), day(400), day(500), day(600), day(700), day(800)]),
    ).toBe(450);
  });

  it('is null with too few days with answers', () => {
    const six = Array.from({ length: SPEED_MIN_USUAL_DAYS - 1 }, () => day(100));
    expect(usualSpeed(six)).toBeNull();
    expect(usualSpeed([...six, day(null), day(100, 0)])).toBeNull();
    expect(usualSpeed([...six, day(100)])).toBe(100);
  });
});

describe('speedLevel', () => {
  it('is null without either figure: never a false Normal or Slow', () => {
    expect(speedLevel([null, 100])).toBeNull();
    expect(speedLevel([100, null])).toBeNull();
    expect(speedLevel([null, null])).toBeNull();
  });

  it('is normal at the usual speed, and for a small slowdown of a fast service', () => {
    expect(speedLevel([100, 100])).toBe('normal');
    expect(speedLevel([600, 600])).toBe('normal');
    // 1.6 times, but only 50 ms more: nobody notices.
    expect(speedLevel([130, 80])).toBe('normal');
    // 199 ms more at twice: still under the floor.
    expect(speedLevel([398, 199])).toBe('normal');
    expect(speedLevel([1500, 1400])).toBe('normal');
  });

  it('is slow at 1.5 times and 200 ms more, or past the slow line', () => {
    expect(speedLevel([600, 400])).toBe('slow');
    expect(speedLevel([400, 200])).toBe('slow');
    expect(speedLevel([1501, 1450])).toBe('slow');
    expect(speedLevel([2000, 2000])).toBe('slow');
  });

  it('is very slow at 3 times and 750 ms more, or from three times the slow line', () => {
    expect(speedLevel([1050, 300])).toBe('very');
    expect(speedLevel([4500, 4400])).toBe('very');
    // 3 times but only 600 ms more: slow, not very.
    expect(speedLevel([900, 300])).toBe('slow');
  });
});

const windowOf = (services: Record<string, ServiceSpeed>): SpeedWindow => ({
  recent: 3,
  usual: 28,
  services,
});

describe('rollUpSpeed', () => {
  const speed = windowOf({
    'liveworkspace:site': [80, 80],
    'liveworkspace:accounts': [120, 110],
    'liveworkspace:index': [null, 90],
    'livediagram:api': [700, 300],
    'livediagram:realtime': [700, 300],
    'livediagram:editor': [1400, 200],
    'liveplanner:api': [null, null],
  });

  it('takes the most severe level among a group’s judged services, and names the furthest', () => {
    const r = rollUpSpeed(speed, 'livediagram');
    expect(r).toMatchObject({ level: 'very', judged: 3, total: 3, slower: 3 });
    expect(r.furthest).toEqual({ id: 'livediagram:editor', recent: 1400, usual: 200 });
  });

  it('is normal when every judged service is, with the medians of their figures', () => {
    expect(rollUpSpeed(speed, 'liveworkspace')).toEqual({
      level: 'normal',
      judged: 2,
      total: 3,
      slower: 0,
      recent: 100,
      usual: 95,
      furthest: { id: 'liveworkspace:accounts', recent: 120, usual: 110 },
    });
  });

  it('rolls the page up over every service on it', () => {
    const r = rollUpSpeed(speed, 'all');
    expect(r).toMatchObject({
      level: 'very',
      judged: 5,
      total: 7,
      slower: 3,
      recent: 700,
      usual: 200,
    });
  });

  it('puts a more severe service first even when another is further by ratio', () => {
    const r = rollUpSpeed(windowOf({ 'a:x': [4600, 2000], 'a:y': [250, 100] }), 'a');
    expect(r.level).toBe('very');
    expect(r.furthest?.id).toBe('a:x');
  });

  it('is neutral with nothing judged: no data, or too few checks', () => {
    const none = { level: null, judged: 0, slower: 0, recent: null, usual: null, furthest: null };
    expect(rollUpSpeed(undefined, 'all')).toEqual({ ...none, total: 0 });
    expect(rollUpSpeed(speed, 'liveplanner')).toEqual({ ...none, total: 1 });
    expect(rollUpSpeed(speed, 'nothing')).toEqual({ ...none, total: 0 });
  });

  it('counts only the services on the page when it is given them', () => {
    expect(rollUpSpeed(speed, 'livediagram', ['livediagram:api']).judged).toBe(1);
    expect(rollUpSpeed(speed, 'all', ['liveworkspace:site']).level).toBe('normal');
  });
});
