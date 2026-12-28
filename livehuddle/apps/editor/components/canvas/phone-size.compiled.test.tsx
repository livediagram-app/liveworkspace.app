// @vitest-environment jsdom
// What a phone-size window changes on the canvas, as the editor's build runs it, through the React Compiler
// (docs/specs/003-system-architecture/react-state-and-effects.md "The React Compiler"): a window made narrow, or a
// tablet turned, is followed by what is already on screen.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
const { TopCenterChrome } = await vi.importActual<typeof import('../chrome/TopCenterChrome')>(
  '../chrome/TopCenterChrome?compiled',
);

let phone = false;
const listeners = new Set<() => void>();
beforeEach(() => {
  phone = false;
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return phone && query.includes('max-width');
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const narrow = () =>
  act(() => {
    phone = true;
    for (const l of [...listeners]) l();
  });

it('names the press of an armed tool for the pointer in use', () => {
  const props = {
    readOnly: false,
    pendingDraw: { type: 'image' },
    onCancelDraw: vi.fn(),
    onExitFormatTool: vi.fn(),
    formatSourceId: null,
  } as unknown as ComponentProps<typeof TopCenterChrome>;
  render(<TopCenterChrome {...props} />);
  expect(screen.getByText('Click to drop or drag to draw image bounds')).toBeTruthy();
  narrow();
  expect(screen.getByText('Tap to drop or drag to draw image bounds')).toBeTruthy();
});
