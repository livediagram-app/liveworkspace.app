// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { automaticPresenceColour, PRESENCE_COLOUR_VALUES } from '@liveworkspace/settings/presence';
import { contrastRatio } from '@liveknowledge/document';
import { PageMakersStackView, STACK_MAX, makersOf } from './PageMakersStack';
import { Disc } from './PageHealthCard';

afterEach(cleanup);

const names: Record<string, string> = { u1: 'Priya Shah', u2: 'Sam Lee' };
const nameOf = (id: string | undefined) => (id ? names[id] : undefined);

describe('who made the page, in the top row', () => {
  it('names the creator first, then the editors; an agent for its person, an unknown person as Guest', () => {
    const makers = makersOf(
      [
        { by: 'u1', at: 1, kind: 'human' },
        { by: 'u1', at: 2, kind: 'ai', agent: 'Claude' },
        { by: 'g9', at: 3, kind: 'human' },
      ],
      nameOf,
    );
    expect(makers.map((m) => `${m.name}, ${m.role}`)).toEqual([
      'Priya Shah, Created',
      'Claude for Priya Shah, Edited',
      'Guest, Edited',
    ]);
    render(<PageMakersStackView makers={makers} />);
    expect(screen.getByRole('img', { name: 'Priya Shah, Created' }).textContent).toBe('PS');
    expect(screen.getByRole('img', { name: 'Claude for Priya Shah, Edited' })).toBeTruthy();
  });

  it('gives two guests of one name, and their agents, a row each', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const guest = (at: number, agent?: string) => ({
      by: 'guest:Bright Marlin (Guest)',
      at,
      ...(agent ? { kind: 'ai' as const, agent } : { kind: 'human' as const }),
    });
    const two = [guest(1), guest(2), guest(3, 'Claude'), guest(4, 'Claude')];
    const keys = makersOf(two, nameOf).map((m) => m.key);
    expect(new Set(keys).size).toBe(4);
    // A writer who joins later moves nobody's row.
    const more = makersOf([...two, guest(5)], nameOf).map((m) => m.key);
    expect(more.slice(0, 4)).toEqual(keys);
    render(<PageMakersStackView makers={makersOf(two, nameOf)} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('counts the rest past the row in a last disc', () => {
    const many = Array.from({ length: STACK_MAX + 3 }, (_, i) => ({
      by: `x${i}`,
      at: i,
      kind: 'human' as const,
    }));
    render(<PageMakersStackView makers={makersOf(many, () => 'Someone Here')} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(STACK_MAX);
    expect(screen.getByRole('img', { name: 'And 4 more' }).textContent).toBe('+4');
  });

  it('draws nothing with nobody known', () => {
    const { container } = render(<PageMakersStackView makers={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('every person wears their presence colour (Work Tracker 1497)', () => {
  it('in the top row: their own colour, else the Automatic one from their name; an agent its owner’s; never a guest', () => {
    const makers = makersOf(
      [
        { by: 'u1', at: 1, kind: 'human' },
        { by: 'u2', at: 2, kind: 'human' },
        { by: 'u1', at: 3, kind: 'ai', agent: 'Claude' },
        { by: 'g9', at: 4, kind: 'human' },
      ],
      nameOf,
      { u1: '#ec4899' },
    );
    expect(makers.map((m) => m.color)).toEqual([
      '#ec4899',
      automaticPresenceColour('Sam Lee').value,
      '#ec4899',
      undefined,
    ]);
    render(<PageMakersStackView makers={makers} />);
    const priya = screen.getByRole('img', { name: 'Priya Shah, Created' });
    expect(priya.style.getPropertyValue('--identity')).toBe('#ec4899');
    expect(priya.className).toContain('bg-(--identity)');
    expect(
      screen.getByRole('img', { name: 'Guest, Edited' }).style.getPropertyValue('--identity'),
    ).toBe('');
  });

  it("in the rail's discs: their colour, the Automatic one without it, a guest's figure, and '?' with no name", () => {
    const { container, rerender } = render(<Disc name="Priya Shah" color="#ec4899" />);
    const disc = () => container.firstElementChild as HTMLElement;
    expect(disc().style.getPropertyValue('--identity')).toBe('#ec4899');
    expect(disc().textContent).toBe('PS');
    rerender(<Disc name="Sam Lee" />);
    expect(disc().style.getPropertyValue('--identity')).toBe(
      automaticPresenceColour('Sam Lee').value,
    );
    rerender(<Disc name="Guest" />);
    expect(disc().style.getPropertyValue('--identity')).toBe('');
    rerender(<Disc name={undefined} />);
    expect(disc().textContent).toBe('?');
    expect(disc().className).toContain('bg-slate-200');
  });
});

// docs/specs/030-knowledgebase/page-surface.md "Who made the page" (Work Tracker 1888): an agent's sparkle wears its
// owner's colour, so whose agent it is reads without a hover.
describe('an agent wears its owner’s colour (Work Tracker 1888)', () => {
  it('two people’s agents on one page in two colours, each its owner’s, the sparkle kept and named on hover', () => {
    const makers = makersOf(
      [
        { by: 'u1', at: 1, kind: 'ai', agent: 'Claude' },
        { by: 'u2', at: 2, kind: 'ai', agent: 'Cursor' },
      ],
      nameOf,
      { u1: '#ec4899' },
    );
    render(<PageMakersStackView makers={makers} />);
    const priyas = screen.getByRole('img', { name: 'Claude for Priya Shah, Created' });
    const sams = screen.getByRole('img', { name: 'Cursor for Sam Lee, Edited' });
    expect(priyas.style.getPropertyValue('--identity')).toBe('#ec4899');
    // Sam has no colour of their own: the Automatic one from his name, the one his own disc wears.
    expect(sams.style.getPropertyValue('--identity')).toBe(
      automaticPresenceColour('Sam Lee').value,
    );
    expect(priyas.style.getPropertyValue('--identity')).not.toBe(
      sams.style.getPropertyValue('--identity'),
    );
    for (const disc of [priyas, sams]) {
      expect(disc.className).toContain('bg-(--identity)');
      // The sparkle, never initials, in the fill's ink: white or the dark ink, whichever reads at AA.
      expect(disc.querySelector('svg')).toBeTruthy();
      expect(disc.textContent).toBe('');
      expect(['#ffffff', '#020617']).toContain(disc.style.getPropertyValue('--identity-ink'));
    }
  });

  it("draws two people's agents of one name as two discs, each in its owner's colour", () => {
    const makers = makersOf(
      [
        { by: 'u1', at: 1, kind: 'ai', agent: 'Claude' },
        { by: 'u2', at: 2, kind: 'ai', agent: 'Claude' },
      ],
      nameOf,
      { u1: '#ec4899' },
    );
    expect(new Set(makers.map((m) => m.key)).size).toBe(2);
    render(<PageMakersStackView makers={makers} />);
    expect(
      screen
        .getByRole('img', { name: 'Claude for Priya Shah, Created' })
        .style.getPropertyValue('--identity'),
    ).toBe('#ec4899');
    expect(
      screen
        .getByRole('img', { name: 'Claude for Sam Lee, Edited' })
        .style.getPropertyValue('--identity'),
    ).toBe(automaticPresenceColour('Sam Lee').value);
  });

  it('keeps the brand tint for an agent whose owner nobody here can name', () => {
    const makers = makersOf([{ by: 'g9', at: 1, kind: 'ai', agent: 'Claude' }], nameOf);
    expect(makers[0]!.color).toBeUndefined();
    render(<PageMakersStackView makers={makers} />);
    const disc = screen.getByRole('img', { name: 'Claude, Created' });
    expect(disc.className).toContain('bg-brand-100');
    expect(disc.querySelector('svg')).toBeTruthy();
  });

  it('keeps the sparkle legible on every presence colour, light and dark', () => {
    for (const colour of PRESENCE_COLOUR_VALUES) {
      cleanup();
      render(
        <PageMakersStackView
          makers={[
            { key: 'ai:x', name: 'Claude for Priya Shah', ai: true, role: 'Edited', color: colour },
          ]}
        />,
      );
      const disc = screen.getByRole('img', { name: 'Claude for Priya Shah, Edited' });
      const v = (n: string) => disc.style.getPropertyValue(n);
      // A glyph is a graphic: 3:1 at least on its fill, in both appearances.
      expect(contrastRatio(v('--identity-ink'), v('--identity'))).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(v('--identity-deep-ink'), v('--identity-deep'))).toBeGreaterThanOrEqual(
        3,
      );
    }
  });
});
