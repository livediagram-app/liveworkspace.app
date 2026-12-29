// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HeaderCloseWell } from './HeaderCloseWell';
import { HeaderHelpLink } from './HeaderHelpLink';
import { HeaderMaximiseButton } from './HeaderMaximiseButton';
import { HeaderMenuButton } from './HeaderMenuButton';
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

  // close-button.md "The ⋯ menu, inside the pill": `?`, then ⋯, then X, a hairline either side of the ⋯.
  describe('with a ⋯ menu', () => {
    const menu = (expanded = false, onClick = () => {}) => (
      <HeaderMenuButton label="More for WI-12" expanded={expanded} onClick={onClick} />
    );
    const parts = (root: HTMLElement) =>
      [
        ...root.querySelectorAll<HTMLElement>('[data-header-close-well] > [data-header-well-part]'),
      ].map((p) => p.dataset.headerWellPart);
    const lines = (root: HTMLElement) => [
      ...root.querySelectorAll<HTMLElement>('[data-header-close-well] > span[aria-hidden]'),
    ];

    it('puts the ⋯ between Help and the close, a hairline either side, in the one 44px pill', () => {
      const onClick = vi.fn();
      const { container } = render(
        <HeaderCloseWell help={help} menu={menu(false, onClick)} onClose={() => {}} />,
      );
      const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
      expect(well.className).toMatch(/\bh-11\b/);
      expect(well.className).toMatch(/\brounded-full\b/);
      expect(parts(container)).toEqual(['help', 'menu', 'close']);
      // Children in order: Help, hairline, ⋯, hairline, close.
      expect(
        [...well.children].map((c) => c.getAttribute('data-header-well-part') ?? 'line'),
      ).toEqual(['help', 'line', 'menu', 'line', 'close']);
      const more = screen.getByRole('button', { name: 'More for WI-12' });
      expect(more.className).toMatch(/\bsize-11\b/);
      expect(more.className).not.toMatch(/rounded/);
      expect(more.getAttribute('aria-haspopup')).toBe('menu');
      expect(more.getAttribute('aria-expanded')).toBe('false');
      expect(more.className).toMatch(/focus-visible:outline-brand-600/);
      fireEvent.click(more);
      expect(onClick).toHaveBeenCalledTimes(1);
      // Tab order: Help, the ⋯, the close.
      const focusable = [...well.querySelectorAll('a, button')].map((el) =>
        el.getAttribute('aria-label'),
      );
      expect(focusable).toEqual(['Learn about Import', 'More for WI-12', 'Close']);
    });

    it('fades only the hairlines beside the lit part, and both while its menu is open', () => {
      const { container } = render(
        <HeaderCloseWell help={help} menu={menu()} onClose={() => {}} />,
      );
      for (const line of lines(container)) {
        const cls = line.getAttribute('class') ?? '';
        expect(cls).toMatch(/\[:hover\+&\]:opacity-0/);
        expect(cls).toMatch(/\[&:has\(\+:hover\)\]:opacity-0/);
        expect(cls).toMatch(/\[:active\+&\]:opacity-0/);
        expect(cls).toMatch(/aria-expanded=true/);
        // Not the whole pill's group: Help's hover leaves the hairline beyond the ⋯ in place.
        expect(cls).not.toMatch(/group-has/);
      }
    });

    it('keeps the ⋯ lit while its menu is open', () => {
      render(<HeaderCloseWell help={help} menu={menu(true)} onClose={() => {}} />);
      const more = screen.getByRole('button', { name: 'More for WI-12' });
      expect(more.getAttribute('aria-expanded')).toBe('true');
      expect(more.className).toMatch(/aria-expanded:bg-slate-900\/\[0\.12\]/);
    });

    it('rounds the ⋯ at the end it holds when Help or the close is left out', () => {
      const { container, rerender } = render(<HeaderCloseWell help={help} menu={menu()} />);
      const part = () => container.querySelector<HTMLElement>('[data-header-well-part="menu"]')!;
      expect(parts(container)).toEqual(['help', 'menu']);
      expect(part().className).toMatch(/\[&_\[data-header-well-button\]\]:rounded-r-full/);
      expect(part().className).not.toMatch(/rounded-l-full/);
      expect(lines(container)).toHaveLength(1);
      rerender(<HeaderCloseWell menu={menu()} onClose={() => {}} />);
      expect(parts(container)).toEqual(['menu', 'close']);
      expect(part().className).toMatch(/\[&_\[data-header-well-button\]\]:rounded-l-full/);
      expect(part().className).not.toMatch(/rounded-r-full/);
    });

    it('takes the dark tone over a picture', () => {
      render(<HeaderCloseWell help={help} menu={menu()} onClose={() => {}} tone="dark" />);
      const more = screen.getByRole('button', { name: 'More for WI-12' });
      expect(more.className).toMatch(/\btext-white\b/);
      expect(more.className).toMatch(/hover:bg-white\/20/);
    });

    it('leaves the pill as it was with no ⋯', () => {
      const { container } = render(<HeaderCloseWell help={help} onClose={() => {}} />);
      expect(container.querySelector('[data-header-well-part]')).toBeNull();
      expect(container.querySelector('[data-header-menu]')).toBeNull();
      expect(lines(container)).toHaveLength(1);
    });

    it('keeps the ⋯ alone, round, inside Tools', () => {
      const { container } = render(
        <DialogInlineContext.Provider value={true}>
          <HeaderCloseWell help={help} menu={menu()} onClose={() => {}} />
        </DialogInlineContext.Provider>,
      );
      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
      expect(screen.getByRole('button', { name: 'More for WI-12' })).toBeTruthy();
      expect(container.firstElementChild?.className).toMatch(/rounded-full/);
    });
  });
  // close-button.md "Maximise, inside the pill": `?`, then Maximise, then X; with a ⋯ too, `?`, ⋯, Maximise, X.
  describe('with a Maximise', () => {
    const parts = (root: HTMLElement) =>
      [
        ...root.querySelectorAll<HTMLElement>('[data-header-close-well] > [data-header-well-part]'),
      ].map((p) => p.dataset.headerWellPart);
    const maximise = (maximised?: boolean, onClick = () => {}) => (
      <HeaderMaximiseButton
        label={maximised ? 'Minimise Card' : 'Maximise Card'}
        maximised={maximised}
        onClick={onClick}
      />
    );

    it('puts Maximise between Help and the close, a hairline either side, in the one 44px pill', () => {
      const onClick = vi.fn();
      const { container } = render(
        <HeaderCloseWell help={help} maximise={maximise(false, onClick)} onClose={() => {}} />,
      );
      const well = container.querySelector<HTMLElement>('[data-header-close-well]')!;
      expect(well.className).toMatch(/\bh-11\b/);
      expect(
        [...well.children].map((c) => c.getAttribute('data-header-well-part') ?? 'line'),
      ).toEqual(['help', 'line', 'maximise', 'line', 'close']);
      const button = screen.getByRole('button', { name: 'Maximise Card' });
      expect(button.className).toMatch(/\bsize-11\b/);
      expect(button.className).not.toMatch(/rounded/);
      expect(button.className).toMatch(/focus-visible:outline-brand-600/);
      expect(button.className).toMatch(/dark:hover:bg-white\/\[0\.1\]/);
      expect(button.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
      // Tab order: Help, Maximise, the close.
      expect(
        [...well.querySelectorAll('a, button')].map((el) => el.getAttribute('aria-label')),
      ).toEqual(['Learn about Import', 'Maximise Card', 'Close']);
    });

    it('is pressed, and draws Minimise, while maximised', () => {
      const { container, rerender } = render(
        <HeaderCloseWell help={help} maximise={maximise(false)} onClose={() => {}} />,
      );
      const glyph = () => container.querySelector('[data-header-maximise] svg')?.innerHTML ?? '';
      const before = glyph();
      rerender(<HeaderCloseWell help={help} maximise={maximise(true)} onClose={() => {}} />);
      const button = screen.getByRole('button', { name: 'Minimise Card' });
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(glyph()).not.toBe(before);
    });

    it('is a plain action, not pressed, with no state and no tooltip when asked', () => {
      render(
        <HeaderCloseWell
          help={help}
          maximise={<HeaderMaximiseButton label="Full Screen" onClick={() => {}} tooltip={false} />}
          onClose={() => {}}
        />,
      );
      const button = screen.getByRole('button', { name: 'Full Screen' });
      expect(button.hasAttribute('aria-pressed')).toBe(false);
    });

    it('runs Help, ⋯, Maximise, then the close with both middle parts', () => {
      const { container } = render(
        <HeaderCloseWell
          help={help}
          menu={<HeaderMenuButton label="More for WI-12" onClick={() => {}} />}
          maximise={maximise(false)}
          onClose={() => {}}
        />,
      );
      expect(parts(container)).toEqual(['help', 'menu', 'maximise', 'close']);
      expect(
        container.querySelectorAll('[data-header-close-well] > span[aria-hidden]'),
      ).toHaveLength(3);
    });

    it('rounds Maximise at the end it holds when Help or the close is left out', () => {
      const { container, rerender } = render(<HeaderCloseWell help={help} maximise={maximise()} />);
      const part = () =>
        container.querySelector<HTMLElement>('[data-header-well-part="maximise"]')!;
      expect(part().className).toMatch(/\[&_\[data-header-well-button\]\]:rounded-r-full/);
      rerender(<HeaderCloseWell maximise={maximise()} onClose={() => {}} />);
      expect(parts(container)).toEqual(['maximise', 'close']);
      expect(part().className).toMatch(/\[&_\[data-header-well-button\]\]:rounded-l-full/);
    });

    it('takes the dark tone over a picture', () => {
      render(<HeaderCloseWell help={help} maximise={maximise()} onClose={() => {}} tone="dark" />);
      const button = screen.getByRole('button', { name: 'Maximise Card' });
      expect(button.className).toMatch(/\btext-white\b/);
      expect(button.className).toMatch(/hover:bg-white\/20/);
    });

    it('keeps Maximise alone, round, inside Tools', () => {
      const { container } = render(
        <DialogInlineContext.Provider value={true}>
          <HeaderCloseWell help={help} maximise={maximise()} onClose={() => {}} />
        </DialogInlineContext.Provider>,
      );
      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Maximise Card' })).toBeTruthy();
      expect(container.firstElementChild?.className).toMatch(
        /\[&_\[data-header-well-button\]\]:rounded-full/,
      );
    });
  });
});
