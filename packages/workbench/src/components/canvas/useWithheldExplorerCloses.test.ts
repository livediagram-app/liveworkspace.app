// @vitest-environment jsdom
// docs/specs/007-editor/editor-app.md "A phone held sideways": the Explorer is withheld there, and an open one closes.
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useExplorerPanelWithheld, useWithheldExplorerCloses } from './useWithheldExplorerCloses';

describe('useWithheldExplorerCloses', () => {
  it('closes an open Explorer once it is withheld', () => {
    const close = vi.fn();
    const { rerender } = renderHook(
      ({ withheld }: { withheld: boolean }) => useWithheldExplorerCloses(withheld, true, close),
      { initialProps: { withheld: false } },
    );
    expect(close).not.toHaveBeenCalled();
    rerender({ withheld: true });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('closes one opened while withheld', () => {
    const close = vi.fn();
    const { rerender } = renderHook(
      ({ open }: { open: boolean }) => useWithheldExplorerCloses(true, open, close),
      { initialProps: { open: false } },
    );
    expect(close).not.toHaveBeenCalled();
    rerender({ open: true });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('leaves a shown Explorer alone', () => {
    const close = vi.fn();
    renderHook(() => useWithheldExplorerCloses(false, true, close));
    expect(close).not.toHaveBeenCalled();
  });
});

// Work Tracker 2023 (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The rule"): a phone has no Explorer
// panel, so it is withheld there whatever the frame says, and one open closes.
describe('useExplorerPanelWithheld', () => {
  const viewport = (phone: boolean) =>
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: phone,
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
  afterEach(() => vi.unstubAllGlobals());

  it('withholds the panel on a phone and closes one open', () => {
    viewport(true);
    const close = vi.fn();
    const { result } = renderHook(() => useExplorerPanelWithheld(false, true, close));
    expect(result.current).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('shows it on a desktop or tablet unless the frame withholds it', () => {
    viewport(false);
    const close = vi.fn();
    const { result, rerender } = renderHook(
      ({ withheld }: { withheld: boolean }) => useExplorerPanelWithheld(withheld, true, close),
      { initialProps: { withheld: false } },
    );
    expect(result.current).toBe(false);
    expect(close).not.toHaveBeenCalled();
    rerender({ withheld: true });
    expect(result.current).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
