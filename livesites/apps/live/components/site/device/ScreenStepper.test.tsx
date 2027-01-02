// @vitest-environment jsdom
// "Screen 3 of 7" (device-preview.md): counted by what the device shows under its strip, and kept true as the page
// grows with the view still.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { DEFAULT_FRAME } from '../devices';
import { resetSiteEditorForTests, setSiteEditor } from '../site-editor-store';
import { offsetForScroll, startTop } from './device-hold';
import { setHold } from './hold-store';
import { ScreenStepper } from './ScreenStepper';
import { shownBody } from './shown-body';

const step = vi.hoisted(() => vi.fn());
vi.mock('../site-view', async (orig) => ({
  ...(await orig<object>()),
  useSiteView: () => ({ step }),
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', async (orig) => ({
  ...(await orig<object>()),
  useIsMobileViewport: () => false,
}));

const on = (device: string) => ({ ...DEFAULT_FRAME, device });
beforeEach(() => {
  resetSiteEditorForTests();
  setSiteEditor({ frame: on('iphone-17'), placed: true });
  setHold({ clearance: 100, pageHeight: 3400, canvas: { width: 1440, height: 900 } });
});
afterEach(cleanup);

function show(scroll: number) {
  const store = createViewportStore(0.75);
  const start = startTop(shownBody(on('iphone-17'))!, 0.75, 100);
  store.setOffset({ x: 0, y: offsetForScroll(scroll, start, 0.75, 900) });
  render(
    <ViewportStoreProvider store={store}>
      <ScreenStepper left={16} />
    </ViewportStoreProvider>,
  );
  return () => screen.getByRole('group').textContent;
}

it('counts by the screen less its strip, and again when the page grows', () => {
  const words = show(812);
  // 3400 is five of 812, where it would be four of the whole 874.
  expect(words()).toContain('Screen 2 of 5');
  act(() => setHold({ pageHeight: 6500 }));
  expect(words()).toContain('Screen 2 of 9');
  act(() => setHold({ pageHeight: 800 }));
  expect(screen.queryByRole('group')).toBeNull();
});

it('steps on and back, and stops at the page’s start', () => {
  show(0);
  expect(screen.getByRole('button', { name: 'Previous Screen' })).toHaveProperty('disabled', true);
  fireEvent.click(screen.getByRole('button', { name: 'Next Screen' }));
  expect(step).toHaveBeenCalledWith(1);
});
