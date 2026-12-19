// @vitest-environment jsdom

// The themed chrome's <style> (useEditorAccent.ts): one sheet with both halves of the theme, rewritten in place when
// the theme changes, gone on unmount. Both halves in it is what lets an appearance flipped by the OS under an open
// editor repaint the tint with no re-render (Work Tracker 1942).
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { editorAccentCss } from './editor-accent';
import { themeAccentPair, useEditorAccentStroke } from './useEditorAccent';

const sheet = () => document.getElementById('lvd-editor-accent')?.textContent ?? null;

afterEach(() => document.getElementById('lvd-editor-accent')?.remove());

describe('useEditorAccentStroke', () => {
  it('writes both halves of the theme into one sheet', () => {
    const { unmount } = renderHook(() => useEditorAccentStroke('#0d9488', '#5eead4'));
    expect(sheet()).toBe(editorAccentCss('#0d9488', '#5eead4'));
    unmount();
    expect(sheet()).toBeNull();
  });

  it('spins both halves from one stroke when given one', () => {
    renderHook(() => useEditorAccentStroke('#15803d'));
    expect(sheet()).toBe(editorAccentCss('#15803d'));
  });

  it('rewrites the sheet in place for a new theme, and removes it for none', () => {
    type Strokes = { light: string | null; dark: string | null };
    const { rerender } = renderHook<void, Strokes>(
      ({ light, dark }) => useEditorAccentStroke(light, dark),
      { initialProps: { light: '#0d9488', dark: '#5eead4' } },
    );
    const el = document.getElementById('lvd-editor-accent');
    rerender({ light: '#15803d', dark: '#86efac' });
    expect(document.getElementById('lvd-editor-accent')).toBe(el);
    expect(sheet()).toBe(editorAccentCss('#15803d', '#86efac'));
    rerender({ light: null, dark: null });
    expect(sheet()).toBeNull();
  });
});

describe('themeAccentPair', () => {
  const strokes: Record<string, Record<'light' | 'dark', string | null>> = {
    teal: { light: '#0d9488', dark: '#5eead4' },
    brand: { light: null, dark: null },
  };
  const strokeIn = (id: string, half: 'light' | 'dark') => strokes[id]?.[half];

  it("reads the theme's stroke in each half, whatever the viewer's appearance", () => {
    expect(themeAccentPair('teal', strokeIn)).toEqual({ light: '#0d9488', dark: '#5eead4' });
  });

  it('is empty for no theme and for a theme without a stroke', () => {
    expect(themeAccentPair(undefined, strokeIn)).toEqual({ light: null, dark: null });
    expect(themeAccentPair('brand', strokeIn)).toEqual({ light: null, dark: null });
    expect(themeAccentPair('nope', strokeIn)).toEqual({ light: null, dark: null });
  });
});
