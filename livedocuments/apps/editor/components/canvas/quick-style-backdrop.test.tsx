// @vitest-environment jsdom
// The Quick Style bar's Backdrop (docs/specs/008-canvas/quick-style-panel.md "Sections"): Auto, On and Off over a line
// saying what is drawn now, and a button that shows whether a plate is drawn.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuickStyleApi } from '@/hooks/canvas/useQuickStyle';
import { publishPlated } from '@/lib/backdrop-plated';
import type { PageDesignView } from '@/lib/page-design-views';
import { BackdropIcon, BackdropRow, backdropLine } from './quick-style-backdrop';

const views = (plated: string[]) => [{ plated } as unknown as PageDesignView];

afterEach(() => {
  cleanup();
  act(() => publishPlated([]));
});

describe('backdropLine', () => {
  it('says what each choice draws now', () => {
    expect(backdropLine('on', 'none')).toBe('On, whatever the theme or design.');
    expect(backdropLine('off', 'all')).toBe('Off, whatever the theme or design.');
    expect(backdropLine('auto', 'all')).toMatch(/^Auto: drawn now/);
    expect(backdropLine('auto', 'some')).toBe('Auto: drawn now under some of these texts.');
    expect(backdropLine('auto', 'none')).toBe('Auto: no plate is needed here.');
    expect(backdropLine(null, 'none')).toMatch(/differ/);
  });
});

describe('BackdropRow', () => {
  it('is a radio group of Auto, On and Off that sets the choice', async () => {
    const setBackdrop = vi.fn();
    render(
      <BackdropRow
        backdrop={{ value: 'auto', ids: ['t'] }}
        quickStyle={{ setBackdrop } as unknown as QuickStyleApi}
        title="Backdrop"
        showTitle
      />,
    );
    const group = await screen.findByRole('radiogroup', { name: 'Backdrop' });
    const radios = Array.from(group.querySelectorAll('[role="radio"]'));
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual(['Auto', 'On', 'Off']);
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Off' }));
    expect(setBackdrop).toHaveBeenCalledWith('off');
  });

  it('follows the canvas: Auto reads drawn while the guard plates the text', async () => {
    render(
      <BackdropRow
        backdrop={{ value: 'auto', ids: ['t'] }}
        quickStyle={{ setBackdrop: vi.fn() } as unknown as QuickStyleApi}
        title="Backdrop"
        showTitle={false}
      />,
    );
    expect((await screen.findByText(/no plate is needed/)).textContent).toBeTruthy();
    act(() => publishPlated(views(['t'])));
    expect(await screen.findByText(/drawn now, as the design/)).toBeTruthy();
  });
});

describe('BackdropIcon', () => {
  it('shows whether the plate is drawn, muted when some are or the choices differ', () => {
    const { container, rerender } = render(<BackdropIcon backdrop={{ value: 'on', ids: ['a'] }} />);
    const span = () => container.querySelector('[data-backdrop-drawn]')!;
    expect(span().getAttribute('data-backdrop-drawn')).toBe('none');
    act(() => publishPlated(views(['a'])));
    expect(span().getAttribute('data-backdrop-drawn')).toBe('all');
    expect(span().hasAttribute('data-mixed')).toBe(false);
    rerender(<BackdropIcon backdrop={{ value: 'auto', ids: ['a', 'b'] }} />);
    expect(span().getAttribute('data-backdrop-drawn')).toBe('some');
    expect(span().hasAttribute('data-mixed')).toBe(true);
    rerender(<BackdropIcon backdrop={{ value: null, ids: ['a'] }} />);
    expect(span().hasAttribute('data-mixed')).toBe(true);
  });

  it('publishes a change only when the plated set changes', () => {
    const listener = vi.fn();
    function Probe() {
      listener();
      return <BackdropIcon backdrop={{ value: 'auto', ids: ['a'] }} />;
    }
    render(<Probe />);
    act(() => publishPlated(views(['a'])));
    const after = listener.mock.calls.length;
    act(() => publishPlated(views(['a'])));
    expect(listener.mock.calls.length).toBe(after);
  });
});
