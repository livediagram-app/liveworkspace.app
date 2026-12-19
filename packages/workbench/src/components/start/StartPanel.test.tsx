// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideSearch } from '@liveworkspace/icons/lucide';
import { setPalettePopoverOpen } from '../../lib/palette-popover-open';
import { handStartQuery } from './start-query';
import { START_FIRST_HOME, StartFirst, StartFirstScreen, handStartChoice } from './start-first';
import { noteStartPanelLeft } from './start-panel-open';
import {
  createStartPanel,
  type StartPanelCategory,
  type StartPanelProps,
  type StartPanelResult,
} from './StartPanel';

// The shared start panel each editor binds (its components/start/StartPanel.tsx, whose own tests drive it through
// that editor's real start). These cases cover what the panel does with fake cards, grid and help link.

type Palette = {
  surface: string;
  border: string;
  column: string;
  card: string;
  text: string;
  muted: string;
  focus: string;
};
type Card = { id: string; name: string };
type Group = { mode: 'other'; cards: readonly Card[] };

const PALETTE: Palette = {
  surface: '#ffffff',
  border: '#dddddd',
  column: '#f4f4f4',
  card: '#ffffff',
  text: '#111111',
  muted: '#555555',
  focus: '#3366ff',
};

function CardGrid({
  cards,
  cascade,
  onChoose,
  pointed,
}: {
  cards: readonly Card[];
  palette: Palette;
  cascade: boolean;
  onChoose: (id: string) => void;
  pointed?: string | null;
}) {
  return (
    <div data-cascade={cascade ? 'yes' : 'no'}>
      {cards.map((c) => (
        <button
          key={c.id}
          type="button"
          data-start-card
          data-start-pointed={c.id === pointed ? '' : undefined}
          onClick={() => onChoose(c.id)}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

function HelpLink({ article }: { article: string; variant: 'header' }) {
  return <a href={`/help/${article}`}>Help</a>;
}

function OtherModes({
  groups,
  divided,
  onChoose,
}: {
  groups: readonly Group[];
  palette: Palette;
  divided: boolean;
  cascade: boolean;
  onChoose: (mode: 'other', id: string) => void;
}) {
  return (
    <section aria-label="In Other Modes" data-divided={divided ? 'yes' : 'no'}>
      {groups.flatMap((g) =>
        g.cards.map((c) => (
          <button key={c.id} type="button" data-start-card onClick={() => onChoose(g.mode, c.id)}>
            {c.name}
          </button>
        )),
      )}
    </section>
  );
}

const tint = (_p: Palette, pct: number) => `tint-${pct}`;
const Icon = lucideGlyph(lucideSearch, 15);

type Cat = 'basic' | 'more' | 'whole';
const CATEGORIES: StartPanelCategory<Cat>[] = [
  { id: 'basic', name: 'Basic', line: 'The basics.', icon: Icon },
  { id: 'more', name: 'More', line: 'More of them.', icon: Icon },
  { id: 'whole', name: 'Whole', line: 'A whole way of working.', icon: Icon, below: true },
];
const CARDS: Record<Cat, Card[]> = {
  basic: [
    { id: 'blank', name: 'Blank' },
    { id: 'board', name: 'Board' },
  ],
  more: [{ id: 'retro', name: 'Retro' }],
  whole: [{ id: 'kit', name: 'Kit' }],
};
const search = (q: string): StartPanelResult<Cat, Card>[] =>
  (Object.keys(CARDS) as Cat[])
    .map((category) => ({
      category,
      cards: CARDS[category].filter((c) => c.name.toLowerCase().includes(q.toLowerCase())),
    }))
    .filter((g) => g.cards.length > 0);

const Sheet = createStartPanel({
  app: 'livediagram',
  HelpLink,
  CardGrid,
  tint,
  chosenInk: (p: Palette) => (p.focus === '#3366ff' ? '#000000' : p.focus),
  OtherModes,
  sheet: true,
});
const Fixed = createStartPanel({
  app: 'livedocuments',
  HelpLink,
  CardGrid,
  tint,
  sheet: false,
});

type Props = StartPanelProps<Cat, Palette, Card, string, Group, 'other'>;
const base = (over: Partial<Props> = {}): Props => ({
  titleId: 'start-title',
  title: 'Start',
  line: 'Pick one.',
  searchLabel: 'Find a template',
  noMatchNoun: 'templates',
  helpArticle: 'start',
  palette: PALETTE,
  categories: CATEGORIES,
  initialCategory: 'basic',
  cardsIn: (c) => CARDS[c],
  search,
  onChoose: vi.fn(),
  ...over,
});

const box = () => screen.getByRole('textbox', { name: 'Find a template' });
const rail = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

afterEach(() => {
  setPalettePopoverOpen(false);
  vi.unstubAllGlobals();
});

describe('the start panel, before anything is made', () => {
  // liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's hero": a hero tile opens the start
  // on its category, nothing made until a pick; the pick is handed to the new item's first start.
  it('opens on the asked category, and hands a pick to the frame, never to the start', () => {
    const onChoose = vi.fn();
    const onFirst = vi.fn();
    const onPick = vi.fn();
    render(
      <StartFirst category="more" onChoose={onFirst}>
        <Sheet
          {...base({
            onChoose,
            connect: vi.fn(),
            footLead: [{ id: 'describe', name: 'Describe', icon: <Icon />, onPick }],
            elsewhere: () => [{ mode: 'other', cards: [{ id: 'far', name: 'Retro Far' }] }],
            onChooseElsewhere: vi.fn(),
          })}
        />
      </StartFirst>,
    );
    expect(rail('More').getAttribute('aria-current')).toBe('true');
    // Connect File and other modes make a tab: not before there is one.
    expect(screen.queryByRole('button', { name: /Connect File/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retro' }));
    expect(onFirst).toHaveBeenCalledWith({ category: 'more', card: 'retro' });
    fireEvent.click(screen.getByRole('button', { name: /^Describe/ }));
    expect(onFirst).toHaveBeenLastCalledWith({ category: 'more', card: 'describe' });
    fireEvent.change(box(), { target: { value: 'retro' } });
    expect(screen.queryByRole('region', { name: 'In Other Modes' })).toBeNull();
    expect(onChoose).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('goes back on its ×, nothing made, and lets a Community tile through to its copy', () => {
    const onChoose = vi.fn();
    const onFirst = vi.fn();
    const onClose = vi.fn();
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const referrer = vi
      .spyOn(document, 'referrer', 'get')
      .mockReturnValue('https://x.test/explorer');
    const length = vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
    render(
      <StartFirstScreen header={<p>Header</p>} category="more" onChoose={onFirst}>
        <Sheet
          {...base({
            onChoose,
            onClose,
            cardsIn: (c) =>
              c === 'more' ? [...CARDS.more, { id: 'community:p1', name: 'Shared' }] : CARDS[c],
          })}
        />
      </StartFirstScreen>,
    );
    expect(screen.getByText('Header')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Shared' }));
    expect(onChoose).toHaveBeenCalledWith('community:p1');
    expect(onFirst).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    // Opened on its own, with nothing to go back to: the app's Explorer.
    length.mockReturnValue(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(assign).toHaveBeenCalledWith(START_FIRST_HOME);
    back.mockRestore();
    referrer.mockRestore();
    length.mockRestore();
  });

  // Work Tracker 1831: two hero tiles on one category each land on their own card.
  it('points out the card the link names, until another category is picked', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const pointed = () => document.querySelector('[data-start-pointed]')?.textContent ?? null;
    window.history.replaceState(null, '', '/new?category=basic&card=board');
    const { unmount } = render(
      <StartFirst category="basic" onChoose={vi.fn()}>
        <Sheet {...base()} />
      </StartFirst>,
    );
    expect(pointed()).toBe('Board');
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    // A search shows other cards: none pointed out there.
    fireEvent.change(box(), { target: { value: 'b' } });
    expect(pointed()).toBeNull();
    fireEvent.change(box(), { target: { value: '' } });
    expect(pointed()).toBe('Board');
    fireEvent.click(rail('More'));
    fireEvent.click(rail('Basic'));
    expect(pointed()).toBeNull();
    unmount();
    // Given outright, it wins over the address; with none, nothing is pointed out.
    render(
      <StartFirst category="basic" onChoose={vi.fn()} card="blank">
        <Sheet {...base()} />
      </StartFirst>,
    );
    expect(pointed()).toBe('Blank');
    window.history.replaceState(null, '', '/');
  });

  it('points out nothing on a start that is not a start-first link', () => {
    window.history.replaceState(null, '', '/new?category=basic&card=board');
    render(<Sheet {...base()} />);
    expect(document.querySelector('[data-start-pointed]')).toBeNull();
    window.history.replaceState(null, '', '/');
  });

  it('opens on its own first category when the asked one is not there', () => {
    render(
      <StartFirst category="gone" onChoose={vi.fn()}>
        <Sheet {...base({ initialCategory: 'more' })} />
      </StartFirst>,
    );
    expect(rail('More').getAttribute('aria-current')).toBe('true');
  });

  it('makes a handed pick once on the next start, on its category', () => {
    const onChoose = vi.fn();
    handStartChoice({ category: 'more', card: 'retro' });
    const { unmount } = render(<Sheet {...base({ onChoose })} />);
    expect(onChoose).toHaveBeenCalledTimes(1);
    expect(onChoose).toHaveBeenCalledWith('retro');
    expect(rail('More').getAttribute('aria-current')).toBe('true');
    unmount();
    // Read once: the next start makes nothing.
    render(<Sheet {...base({ onChoose })} />);
    expect(onChoose).toHaveBeenCalledTimes(1);
  });

  it('makes a handed rail-foot pick, and leaves one it does not offer open on the category', () => {
    const onPick = vi.fn();
    const onChoose = vi.fn();
    handStartChoice({ category: 'basic', card: 'import' });
    const { unmount } = render(
      <Sheet
        {...base({
          onChoose,
          footActions: [{ id: 'import', name: 'Import', icon: <Icon />, onPick }],
        })}
      />,
    );
    expect(onPick).toHaveBeenCalledTimes(1);
    unmount();
    handStartChoice({ category: 'more', card: 'not-offered' });
    render(<Sheet {...base({ onChoose })} />);
    expect(onChoose).not.toHaveBeenCalled();
    expect(rail('More').getAttribute('aria-current')).toBe('true');
  });
});

describe('the start panel', () => {
  it('draws the chosen category with its cards, and steps aside for a palette popover', () => {
    const onChoose = vi.fn();
    const { container } = render(<Sheet {...base({ onChoose, countIn: () => 9 })} />);
    expect(screen.getByRole('heading', { name: 'Basic' })).toBeTruthy();
    expect(rail('Basic').getAttribute('aria-current')).toBe('true');
    expect(rail('Basic').style.color).toBe('rgb(0, 0, 0)');
    expect(rail('More').getAttribute('aria-current')).toBeNull();
    expect(within(rail('More')).getByText('9')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Board' }));
    expect(onChoose).toHaveBeenCalledWith('board');
    // The hairline before the categories below it.
    expect(container.querySelector('nav span[aria-hidden]')).not.toBeNull();
    act(() => setPalettePopoverOpen(true));
    expect(container.querySelector('[data-start-stepped-aside]')).not.toBeNull();
  });

  it('picks a category from the rail, and walks it with Up and Down', () => {
    render(<Sheet {...base()} />);
    fireEvent.click(rail('More'));
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    fireEvent.keyDown(rail('More'), { key: 'ArrowDown' });
    expect(screen.getByRole('heading', { name: 'Whole' })).toBeTruthy();
    fireEvent.keyDown(rail('Whole'), { key: 'ArrowDown' });
    expect(screen.getByRole('heading', { name: 'Basic' })).toBeTruthy();
    fireEvent.keyDown(rail('Basic'), { key: 'ArrowUp' });
    expect(screen.getByRole('heading', { name: 'Whole' })).toBeTruthy();
    fireEvent.keyDown(rail('Whole'), { key: 'Enter' });
    expect(screen.getByRole('heading', { name: 'Whole' })).toBeTruthy();
  });

  it('chooses the rail’s first group while a filter takes the chosen one away, and the chosen one again after', () => {
    const { rerender } = render(<Sheet {...base()} />);
    fireEvent.click(rail('More'));
    rerender(<Sheet {...base({ categories: CATEGORIES.filter((c) => c.id !== 'more') })} />);
    expect(screen.getByRole('heading', { name: 'Basic' })).toBeTruthy();
    expect(rail('Basic').getAttribute('aria-current')).toBe('true');
    rerender(<Sheet {...base()} />);
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
  });

  it('leads a search with its Best Match, names a group the rail does not show, and clears', () => {
    render(
      <Sheet
        {...base({
          search: (q) => [
            ...search(q),
            { category: 'more', name: 'Community', cards: [{ id: 'c1', name: 'Rob' }] },
          ],
        })}
      />,
    );
    fireEvent.change(box(), { target: { value: 'b' } });
    expect(screen.getByRole('region', { name: 'Best Match' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Community' })).toBeTruthy();
    expect(rail('Basic').getAttribute('aria-current')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect((box() as HTMLInputElement).value).toBe('');
    fireEvent.change(box(), { target: { value: 'o' } });
    expect(screen.getByRole('region', { name: 'Basic' })).toBeTruthy();
    // An input method composing a word keeps its Escape: the search stays.
    fireEvent.keyDown(box(), { key: 'Escape', keyCode: 229 });
    expect((box() as HTMLInputElement).value).toBe('o');
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect((box() as HTMLInputElement).value).toBe('');
    // An empty box's Escape is left to the panel.
    fireEvent.keyDown(box(), { key: 'Escape' });
  });

  it('says when nothing matches, and when only other modes match', () => {
    const onChooseElsewhere = vi.fn();
    render(
      <Sheet
        {...base({
          elsewhere: (q) =>
            q === 'sail' ? [{ mode: 'other', cards: [{ id: 'sail', name: 'Sailboat' }] }] : [],
          onChooseElsewhere,
        })}
      />,
    );
    fireEvent.change(box(), { target: { value: 'zzz' } });
    expect(screen.getByText('Try another word.')).toBeTruthy();
    // Its one way forward clears the words and hands the keyboard back to the search.
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect((box() as HTMLInputElement).value).toBe('');
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: 'sail' } });
    expect(screen.getByRole('status').textContent).toContain('Found in other modes.');
    const others = screen.getByRole('region', { name: 'In Other Modes' });
    expect(others.getAttribute('data-divided')).toBe('no');
    fireEvent.click(within(others).getByRole('button', { name: 'Sailboat' }));
    expect(onChooseElsewhere).toHaveBeenCalledWith('other', 'sail');
  });

  it('shows other modes under its own matches, divided', () => {
    render(
      <Sheet
        {...base({
          elsewhere: () => [{ mode: 'other', cards: [{ id: 'bx', name: 'Box' }] }],
          onChooseElsewhere: vi.fn(),
        })}
      />,
    );
    fireEvent.change(box(), { target: { value: 'board' } });
    expect(
      screen.getByRole('region', { name: 'In Other Modes' }).getAttribute('data-divided'),
    ).toBe('yes');
  });

  it('moves among the cards with the arrow keys, Down from the search and Up back to it', () => {
    render(<Sheet {...base()} />);
    fireEvent.change(box(), { target: { value: 'b' } });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    const first = document.activeElement as HTMLElement;
    expect(first.hasAttribute('data-start-card')).toBe(true);
    // The fake grid's cards all stand at the origin, so Right is the next in order.
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).not.toBe(first);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(document.activeElement!, { key: 'x' });
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(box());
    // Not from a card: nothing moves.
    fireEvent.keyDown(screen.getByRole('region', { name: 'Best Match' }), { key: 'ArrowDown' });
    // A search with no cards: Down stays in the box.
    fireEvent.change(box(), { target: { value: 'zzz' } });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(box());
  });

  it('closes on its × and on Escape, not from inside a menu or once handled', () => {
    const onClose = vi.fn();
    render(
      <Sheet
        {...base({
          onClose,
          lead: (
            <div role="menu">
              <button type="button">Mode</button>
            </div>
          ),
        })}
      />,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Mode' }), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    const section = screen.getByRole('region', { name: 'Start' });
    const handled = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    handled.preventDefault();
    section.dispatchEvent(handled);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(section, { key: 'a' });
    fireEvent.keyDown(section, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  // Work Tracker 1026: a press on the panel's background, or the canvas focused as it opens, left the focus outside
  // the panel, and Escape went to the canvas instead.
  it('closes on Escape with the focus on the page or the canvas, ahead of the canvas’s own Escape', () => {
    const onClose = vi.fn();
    const canvasEscape = vi.fn();
    window.addEventListener('keydown', canvasEscape);
    const canvas = document.createElement('div');
    canvas.setAttribute('data-canvas-root', '');
    canvas.tabIndex = -1;
    document.body.append(canvas);
    try {
      const { unmount } = render(<Sheet {...base({ onClose })} />);
      (document.activeElement as HTMLElement | null)?.blur();
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(canvasEscape).not.toHaveBeenCalled();
      canvas.focus();
      fireEvent.keyDown(canvas, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(2);
      // Another key, a composing Escape and one already handled are left alone.
      fireEvent.keyDown(canvas, { key: 'a' });
      fireEvent.keyDown(canvas, { key: 'Escape', isComposing: true });
      const handled = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      handled.preventDefault();
      canvas.dispatchEvent(handled);
      expect(onClose).toHaveBeenCalledTimes(2);
      // A field elsewhere keeps its Escape.
      const field = document.createElement('input');
      document.body.append(field);
      field.focus();
      fireEvent.keyDown(field, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(2);
      field.remove();
      // Stepped aside for a palette popover, it takes no Escape; gone, the canvas has Escape back.
      act(() => setPalettePopoverOpen(true));
      canvas.focus();
      fireEvent.keyDown(canvas, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(2);
      act(() => setPalettePopoverOpen(false));
      unmount();
      canvasEscape.mockClear();
      fireEvent.keyDown(canvas, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(2);
      expect(canvasEscape).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('keydown', canvasEscape);
      canvas.remove();
    }
  });

  it('closes on Escape with the focus left on the tab bar’s Add Tab, not from its fields or menus', () => {
    const onClose = vi.fn();
    const bar = document.createElement('div');
    bar.setAttribute('data-editor-tabbar', '');
    const add = document.createElement('button');
    const rename = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    editable.tabIndex = 0;
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    const item = document.createElement('button');
    menu.append(item);
    bar.append(add, rename, textarea, editable, menu);
    document.body.append(bar);
    try {
      render(<Sheet {...base({ onClose })} />);
      for (const kept of [rename, textarea, editable, item]) {
        kept.focus();
        fireEvent.keyDown(kept, { key: 'Escape' });
      }
      expect(onClose).not.toHaveBeenCalled();
      add.focus();
      fireEvent.keyDown(add, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      bar.remove();
    }
  });

  it('leaves Escape outside it alone where it cannot close', () => {
    render(<Sheet {...base({ onClose: undefined })} />);
    (document.activeElement as HTMLElement | null)?.blur();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('offers Connect File with the foot actions under it, opening the wizard over the start', () => {
    const onPick = vi.fn();
    const connect = vi.fn();
    render(
      <Sheet
        {...base({
          connect,
          footer: () => <span>Sync</span>,
          footActions: [
            { id: 'import', name: 'Import', icon: <Icon />, onPick },
            { id: 'other', name: 'Other', icon: <Icon />, onPick },
          ],
        })}
      />,
    );
    // Work Tracker 1842: a press opens Connect File's wizard (the app draws the dialog); the start stays as it was.
    const entry = screen.getByRole('button', { name: /Connect File/ });
    expect(entry.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(entry);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(rail('Basic').getAttribute('aria-current')).toBe('true');
    expect(entry.getAttribute('aria-current')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Import/ }));
    expect(onPick).toHaveBeenCalled();
    // A footer holding something shows, with its rule.
    expect(screen.getByText('Sync').closest('footer')).toBeTruthy();
  });

  it('draws the foot’s lead entries above Connect File, and alone where it is not offered', () => {
    const onPick = vi.fn();
    const lead = [{ id: 'describe', name: 'Describe', icon: <Icon />, onPick }];
    const foot = [{ id: 'import', name: 'Import', icon: <Icon />, onPick: vi.fn() }];
    const order = () =>
      [...document.querySelectorAll('nav [data-rail]')]
        .map((b) => b.getAttribute('data-rail'))
        .filter((id) => id === 'describe' || id === 'connect' || id === 'import');
    const two = [...lead, { id: 'second', name: 'Second Entry', icon: <Icon />, onPick }];
    const { unmount } = render(
      <Sheet {...base({ connect: vi.fn(), footLead: two, footActions: foot })} />,
    );
    expect(order()).toEqual(['describe', 'connect', 'import']);
    // A rail gap between lead entries, none above the first.
    expect(screen.getByRole('button', { name: /^Second Entry/ }).className).toContain('sm:mt-1');
    expect(screen.getByRole('button', { name: /^Describe/ }).className).not.toContain('sm:mt-1');
    fireEvent.click(screen.getByRole('button', { name: /^Describe/ }));
    expect(onPick).toHaveBeenCalled();
    unmount();
    render(<Sheet {...base({ footLead: lead, footActions: foot })} />);
    expect(order()).toEqual(['describe', 'import']);
    expect(screen.getByRole('button', { name: /^Import/ }).className).toContain('sm:mt-1');
  });

  it('is no sheet where it never closes: no handle, no ×, its own foot and footer', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container } = render(
      <Fixed
        {...(base({
          categories: CATEGORIES.slice(0, 2),
          footer: () => null,
          footActions: [{ id: 'import', name: 'Import', icon: <Icon />, onPick: vi.fn() }],
        }) as Omit<Props, 'elsewhere' | 'onChooseElsewhere'>)}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(container.querySelector('header')!.className).toContain('pr-14');
    expect(container.querySelector('nav span[aria-hidden]')).toBeNull();
    // The chosen row's label is the accent itself.
    expect(rail('Basic').style.color).toBe('rgb(51, 102, 255)');
    expect(screen.getByRole('button', { name: /^Import/ })).toBeTruthy();
    expect(container.querySelector('footer')!.className).toContain('empty:hidden');
    // On a desktop the search is ready to type into.
    expect(document.activeElement).toBe(box());
    fireEvent.keyDown(screen.getByRole('region', { name: 'Start' }), { key: 'Escape' });
  });

  it('arrives calm after another start, with a search handed over', () => {
    noteStartPanelLeft();
    handStartQuery('board');
    const { container } = render(<Sheet {...base()} />);
    expect((box() as HTMLInputElement).value).toBe('board');
    expect(container.querySelector('[data-cascade="no"]')).not.toBeNull();
    expect(container.querySelector('.animate-dialog-in')).toBeNull();
  });

  it("falls back to the first category when the chosen one is gone, and to a group's own id", () => {
    render(
      <Sheet
        {...base({
          initialCategory: 'gone' as Cat,
          search: () => [{ category: 'gone' as Cat, cards: [{ id: 'x', name: 'Xylo' }] }],
        })}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Basic' })).toBeTruthy();
    fireEvent.change(box(), { target: { value: 'y' } });
    expect(screen.getByRole('region', { name: 'gone' })).toBeTruthy();
  });

  it('keeps Up on the first row of a category, outside a search', () => {
    render(<Sheet {...base()} />);
    const blank = screen.getByRole('button', { name: 'Blank' });
    blank.focus();
    fireEvent.keyDown(blank, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(blank);
  });

  it('settles back when dragged down where it cannot close', () => {
    const { container } = render(<Sheet {...base()} />);
    const handle = container.querySelector<HTMLElement>('[data-sheet-handle]')!;
    fireEvent.pointerDown(handle, { clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 400, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 400, pointerId: 1 });
    expect(screen.getByRole('region', { name: 'Start' })).toBeTruthy();
    // It never starts the slide out (docs/specs/007-editor/editor-app.md "Menus are bottom sheets on a phone").
    expect(handle.parentElement!.style.transform).not.toContain('calc');
  });
});
