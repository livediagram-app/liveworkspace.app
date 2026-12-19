// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HeaderCloseWell } from './HeaderCloseWell';
import { HeaderHelpLink } from './HeaderHelpLink';
import { DialogInlineContext } from './dialog-slot';

// liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well": Help and the close
// share one 44px pill, a hairline between them only while both are in it.
const help = <HeaderHelpLink href="/help/tabs/import-tabs/" title="Learn about Import" />;
const hairline = (root: HTMLElement) =>
  root.querySelector('[data-header-close-well] > span[aria-hidden]');

describe('HeaderCloseWell', () => {
  it('holds Help, the hairline and the close in one round 44px well', () => {
    const onClose = vi.fn();
    const { container } = render(<HeaderCloseWell help={help} onClose={onClose} />);
    const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
    expect(well.className).toMatch(/\bh-11\b/);
    expect(well.className).toMatch(/\brounded-full\b/);
    const link = screen.getByRole('link', { name: 'Learn about Import' });
    const close = screen.getByRole('button', { name: 'Close' });
    // Help first, the close last, each half its own end of the pill.
    expect(well.firstElementChild?.contains(link) || well.firstElementChild === link).toBe(true);
    expect(well.lastElementChild?.contains(close) || well.lastElementChild === close).toBe(true);
    expect(link.className).toMatch(/\brounded-l-full\b/);
    expect(close.className).toMatch(/\brounded-r-full\b/);
    expect(hairline(container)).not.toBeNull();
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('fades the hairline while either half is hovered or pressed', () => {
    const { container } = render(<HeaderCloseWell help={help} onClose={() => {}} />);
    const line = hairline(container)!;
    expect(line.getAttribute('class')).toMatch(/group-has-\[:hover\]\/well:opacity-0/);
    expect(line.getAttribute('class')).toMatch(/group-has-\[:active\]\/well:opacity-0/);
  });

  it('keeps the close’s own name', () => {
    render(<HeaderCloseWell help={help} onClose={() => {}} closeLabel="Close Version History" />);
    expect(screen.getByRole('button', { name: 'Close Version History' })).toBeTruthy();
  });

  it('is a circle around Help alone when there is no close, with no hairline', () => {
    const { container } = render(<HeaderCloseWell help={help} />);
    const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
    expect(well.className).toMatch(/\[&_\[data-header-help\]\]:rounded-full/);
    expect(screen.getByRole('link', { name: 'Learn about Import' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(hairline(container)).toBeNull();
  });

  // close-button.md "In a compact panel header": the 20px ghost `?` of the header's reset and minimise, no well,
  // its tap area still 44px on a touch screen.
  it('is the compact `?` with no well in a compact panel header, light and dark', () => {
    const { container } = render(<HeaderCloseWell size="compact" help={help} />);
    const wrap = container.querySelector<HTMLElement>('[data-header-close-well]')!;
    expect(wrap.dataset.size).toBe('compact');
    expect(wrap.className).not.toMatch(/\bh-11\b|bg-slate-900/);
    const link = screen.getByRole('link', { name: 'Learn about Import' });
    expect(link.className).toMatch(/\bsize-5\b/);
    expect(link.className).toMatch(/\btouch-target\b/);
    expect(link.className).toMatch(/\btext-slate-400\b/);
    expect(link.className).toMatch(/\bdark:text-slate-300\b/);
    expect(link.className).not.toMatch(/\bsize-11\b|rounded-l-full/);
  });

  it('draws nothing compact with no Help', () => {
    const { container } = render(<HeaderCloseWell size="compact" />);
    expect(container.innerHTML).toBe('');
  });

  it('lets a Help link set its own size outside a pill', () => {
    render(<HeaderHelpLink href="/help/x/" title="Learn about X" size="compact" tone="dark" />);
    const link = screen.getByRole('link', { name: 'Learn about X' });
    expect(link.className).toMatch(/\bsize-5\b/);
    expect(link.className).toMatch(/\btext-white\/80\b/);
  });

  it('is the plain close when there is no Help, with no well or hairline', () => {
    const { container } = render(<HeaderCloseWell onClose={() => {}} />);
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close.className).toMatch(/\brounded-full\b/);
    expect(container.querySelector('[data-header-close-well]')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('draws nothing with neither', () => {
    const { container } = render(<HeaderCloseWell />);
    expect(container.innerHTML).toBe('');
  });

  it('draws nothing inside Tools, whose own header carries Help and backs out', () => {
    const { container } = render(
      <DialogInlineContext.Provider value>
        <HeaderCloseWell help={help} onClose={() => {}} />
      </DialogInlineContext.Provider>,
    );
    expect(container.innerHTML).toBe('');
  });

  describe('dark tone, over a picture or a video', () => {
    it('is a white well with white halves and a white hairline', () => {
      const { container } = render(<HeaderCloseWell help={help} onClose={() => {}} tone="dark" />);
      const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
      expect(well.className).toMatch(/\bbg-white\/10\b/);
      expect(well.className).not.toMatch(/bg-slate-900/);
      expect(hairline(container)!.getAttribute('class')).toMatch(/\bbg-white\/25\b/);
      const link = screen.getByRole('link', { name: 'Learn about Import' });
      const close = screen.getByRole('button', { name: 'Close' });
      // Help takes the pill's tone from the pill, though it was handed in without one.
      expect(link.className).toMatch(/\btext-white\b/);
      expect(link.className).toMatch(/hover:bg-white\/20/);
      expect(link.className).not.toMatch(/text-slate-700/);
      expect(link.className).toMatch(/\brounded-l-full\b/);
      expect(close.className).toMatch(/\btext-white\b/);
      expect(close.className).toMatch(/hover:bg-white\/20/);
      expect(close.className).toMatch(/\brounded-r-full\b/);
      // The X half lights only on hover: the pill holds the well.
      expect(close.className).not.toMatch(/(^|\s)bg-white\/10\b/);
    });

    it('is the dark close alone when there is no Help', () => {
      const { container } = render(<HeaderCloseWell onClose={() => {}} tone="dark" />);
      const close = screen.getByRole('button', { name: 'Close' });
      expect(close.className).toMatch(/\bbg-white\/10\b/);
      expect(close.className).toMatch(/\brounded-full\b/);
      expect(container.querySelector('[data-header-close-well]')).toBeNull();
    });

    it('rounds Help alone whole in the dark well', () => {
      const { container } = render(<HeaderCloseWell help={help} tone="dark" />);
      const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
      expect(well.className).toMatch(/\bbg-white\/10\b/);
      expect(screen.getByRole('link', { name: 'Learn about Import' }).className).toMatch(
        /\btext-white\b/,
      );
    });

    it('leaves Help light in the default pill', () => {
      render(<HeaderCloseWell help={help} onClose={() => {}} />);
      const link = screen.getByRole('link', { name: 'Learn about Import' });
      expect(link.className).toMatch(/text-slate-700/);
      expect(link.className).not.toMatch(/\btext-white\b/);
    });
  });
});
