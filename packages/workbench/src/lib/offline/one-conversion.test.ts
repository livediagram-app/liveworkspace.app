// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ConversionInProgressError, conversionInProgress, oneConversion } from './one-conversion';

// Whether the browser would ask before the page goes.
const asks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

function held() {
  let land!: () => void;
  let fail!: (e: Error) => void;
  const done = new Promise<void>((resolve, reject) => {
    land = resolve;
    fail = reject;
  });
  return { done, land, fail };
}

describe('oneConversion', () => {
  it('refuses a second conversion of an item while one runs', async () => {
    const first = held();
    const running = oneConversion('a', () => first.done);
    expect(conversionInProgress('a')).toBe(true);
    await expect(oneConversion('a', async () => {})).rejects.toThrow(ConversionInProgressError);
    first.land();
    await running;
    expect(conversionInProgress('a')).toBe(false);
    await expect(oneConversion('a', async () => 'again')).resolves.toBe('again');
  });

  it('has the browser ask before the page goes until the last one has ended', async () => {
    expect(asks()).toBe(false);
    const a = held();
    const b = held();
    const first = oneConversion('a', () => a.done);
    const second = oneConversion('b', () => b.done);
    expect(asks()).toBe(true);
    a.land();
    await first;
    expect(asks()).toBe(true);
    b.fail(new Error('offline'));
    await expect(second).rejects.toThrow('offline');
    expect(asks()).toBe(false);
  });
});
