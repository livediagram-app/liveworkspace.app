import { afterEach, describe, expect, it } from 'vitest';
import { stubResizeObserver } from './stub-resize-observer';

const real = globalThis.ResizeObserver;
const global = globalThis as { ResizeObserver?: typeof ResizeObserver };
afterEach(() => {
  globalThis.ResizeObserver = real;
});

describe('stubResizeObserver', () => {
  it('installs an inert observer where there is none, and keeps one already there', () => {
    delete global.ResizeObserver;
    stubResizeObserver();
    const Stub = globalThis.ResizeObserver;
    const observer = new Stub(() => {});
    const target = {} as Element;
    expect(() => {
      observer.observe(target);
      observer.unobserve(target);
      observer.disconnect();
    }).not.toThrow();
    stubResizeObserver();
    expect(globalThis.ResizeObserver).toBe(Stub);
  });
});
