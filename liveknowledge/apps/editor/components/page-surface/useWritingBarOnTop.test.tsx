// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWritingBarOnTop, writingBarAcross } from './useWritingBarOnTop';

// docs/specs/030-knowledgebase/page-surface.md "The formatting bar": on a touch screen the controls are the phone's
// writing bar, across the page's top row.
const media = (matches: (q: string) => boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: matches(query),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('useWritingBarOnTop', () => {
  it('is false on a desktop with a mouse, at any width', () => {
    media(() => false);
    expect(renderHook(() => useWritingBarOnTop()).result.current).toBe(false);
  });

  it('is true on a touch tablet (no hover), however wide', () => {
    media((q) => q === '(hover: none)');
    expect(renderHook(() => useWritingBarOnTop()).result.current).toBe(true);
  });

  it('is true on a phone', () => {
    media((q) => q.includes('max-width'));
    expect(renderHook(() => useWritingBarOnTop()).result.current).toBe(true);
  });
});

describe('writingBarAcross', () => {
  it('spans the page’s top row, right of a docked tree, and keeps inside its height', () => {
    const row = document.createElement('div');
    row.setAttribute('data-knowledge-top-row', 'page');
    row.getBoundingClientRect = () =>
      ({ left: 264, right: 768, top: 0, bottom: 48, width: 504, height: 48 }) as DOMRect;
    document.body.append(row);
    expect(writingBarAcross()).toEqual({ left: 264, right: 768, bottom: 48 });
  });

  it('answers null with no page row (the whole width), or a row not laid out', () => {
    expect(writingBarAcross()).toBeNull();
    const view = document.createElement('div');
    view.setAttribute('data-knowledge-top-row', 'page');
    document.body.append(view);
    expect(writingBarAcross()).toBeNull();
  });
});
