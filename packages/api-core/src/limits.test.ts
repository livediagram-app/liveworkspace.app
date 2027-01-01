import { describe, expect, it, vi } from 'vitest';
import {
  TabTooLargeError,
  bodyExceedsCap,
  byteLength,
  declaredBodyBytes,
  storeTab,
  tabRefusedLog,
} from './limits';

const sized = (length?: string) =>
  ({ headers: new Headers(length === undefined ? {} : { 'content-length': length }) }) as Request;

describe('a body’s size', () => {
  it('is what the client declared, or unknown when it declared nothing usable', () => {
    expect(declaredBodyBytes(sized('12'))).toBe(12);
    for (const length of [undefined, '', '0', '-4', 'ten', 'Infinity']) {
      expect(declaredBodyBytes(sized(length))).toBeNull();
    }
  });

  it('is measured in bytes when nothing was declared, so a chunked body meets the cap too', () => {
    expect(byteLength('é')).toBe(2);
    expect(bodyExceedsCap(sized('11'), 'x', 10)).toBe(true);
    expect(bodyExceedsCap(sized('10'), 'a much longer body', 10)).toBe(false);
    expect(bodyExceedsCap(sized(), 'ééééé', 10)).toBe(true);
    expect(bodyExceedsCap(sized(), 'éééé', 10)).toBe(false);
  });
});

describe('a tab refused for size', () => {
  it('reads as not stored, and anything else as the error it is', async () => {
    expect(await storeTab(async () => 1)).toBe(true);
    const large = new TabTooLargeError('t1', 9, 'save');
    expect(large).toMatchObject({ name: 'TabTooLargeError', tabId: 't1', bytes: 9, write: 'save' });
    expect(large.message).toBe('tab t1 is 9 bytes, over the tab cap');
    expect(await storeTab(() => Promise.reject(large))).toBe(false);
    await expect(storeTab(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
  });

  it('is logged with the cap it passed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    tabRefusedLog(8)('save', 't1', 9);
    expect(warn).toHaveBeenCalledWith('[tab-size] refused', {
      write: 'save',
      tabId: 't1',
      bytes: 9,
      cap: 8,
    });
    warn.mockRestore();
  });
});
