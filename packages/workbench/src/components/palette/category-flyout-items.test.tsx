// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FlyoutHeader } from './CategoryFlyout';
import {
  CardTile,
  DEFAULT_HINT,
  FLYOUT_FOOTER_CLASS,
  FLYOUT_FOOTER_HEIGHT,
  FLYOUT_FOOTER_ONE_LINE_HEIGHT,
  FlyoutFooter,
  InfoFooter,
  Kbd,
  PictureTile,
  TOUCH_HINT,
} from './category-flyout-items';
import { NOTE, SQUARE, testKit, type TestTile } from './category-flyout-testing';

afterEach(cleanup);

const kit = testKit();
const LONG: TestTile = {
  ...SQUARE,
  description:
    'A long description that runs on well past the two lines the footer has room for. '.repeat(4),
};

// The palette footer's hint with nothing hovered (docs/specs/008-canvas/canvas-and-palette.md): a mouse clicks, a
// touch screen taps, so each pointer is shown its own word. It said "Click" on a phone.
describe('InfoFooter with no tile hovered', () => {
  it('says Click to a mouse and Tap to a touch screen', () => {
    render(<InfoFooter def={null} kit={kit} />);
    const click = screen.getByText(DEFAULT_HINT);
    const tap = screen.getByText(TOUCH_HINT);
    expect(click.className).toMatch(/\bpointer-coarse:hidden\b/);
    expect(tap.className).toMatch(/(^|\s)hidden\b/);
    expect(tap.className).toMatch(/\bpointer-coarse:inline\b/);
  });

  // Work Tracker 1798: a press arms the tile, so the hint says what comes next in the armed banner's words.
  it('says a press arms the tile, in the armed banner’s words', () => {
    expect(DEFAULT_HINT).toContain('Click one, then click to drop or drag to draw it.');
    expect(TOUCH_HINT).toContain('Tap one, then tap to drop or drag to draw it.');
    expect(`${DEFAULT_HINT} ${TOUCH_HINT}`).not.toMatch(/to add one/);
  });

  it("says the editor's own hint when its kit has one (a page, not a canvas)", () => {
    const own = { click: 'Click to add one, or drag it onto the page.', touch: 'Tap to add one.' };
    render(<InfoFooter def={null} kit={{ ...kit, hint: own }} />);
    expect(screen.getByText(own.click)).toBeTruthy();
    expect(screen.getByText(own.touch)).toBeTruthy();
    expect(screen.queryByText(/onto the canvas/)).toBeNull();
  });
});

// docs/specs/007-editor/toolbar-layout.md "The category bar": one height whatever the footer says, so pointing along
// the tiles never resizes the flyout under the pointer.
describe('InfoFooter height', () => {
  const height = (def: TestTile | null) => {
    const { container, unmount } = render(<InfoFooter def={def} kit={kit} />);
    const footer = container.querySelector<HTMLElement>('[data-flyout-footer]')!;
    const out = { height: footer.style.height, minHeight: footer.style.minHeight };
    unmount();
    return out;
  };

  it('is the same fixed height with nothing pointed at, a short tile and a long one', () => {
    const expected = { height: `${FLYOUT_FOOTER_HEIGHT}px`, minHeight: '' };
    expect(height(null)).toEqual(expected);
    expect(height(NOTE)).toEqual(expected);
    expect(height(LONG)).toEqual(expected);
  });

  it('clamps the description to the two lines it has room for', () => {
    render(<InfoFooter def={LONG} kit={kit} />);
    const description = screen.getByText(LONG.description.trim());
    expect(description.className).toMatch(/\bline-clamp-2\b/);
    expect(description.className).toMatch(/\bleading-4\b/);
  });
});

describe('FlyoutFooter', () => {
  it('shows the one hint on every pointer when it has no touch wording', () => {
    render(<FlyoutFooter item={null} hint="Pick one." />);
    expect(screen.getAllByText('Pick one.')).toHaveLength(2);
  });

  it('leaves out the key when the item has none', () => {
    render(<FlyoutFooter item={{ name: 'Blur', text: 'Softens it.' }} hint="" />);
    expect(screen.queryByText('Press')).toBeNull();
  });
});

describe('Kbd', () => {
  it('draws a key cap, smaller inside a tile', () => {
    render(
      <>
        <Kbd>R</Kbd>
        <Kbd small>O</Kbd>
      </>,
    );
    expect(screen.getByText('R').className).toContain('h-5');
    expect(screen.getByText('O').className).toContain('h-4');
  });
});

describe('FlyoutHeader', () => {
  it('holds something at its end in place of a count', () => {
    render(
      <FlyoutHeader
        icon={<svg />}
        title="Crop"
        tagline="Drag a corner."
        aside={<button type="button">Reset</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy();
  });

  // Work Tracker 1798: the Shapes line read "... BPMN and mo..." on a desktop with room for a second line.
  it('wraps its line in full at every width, never cutting it off', () => {
    render(
      <FlyoutHeader
        icon={<svg />}
        title="Shapes"
        tagline="The basics, the flowchart vocabulary, BPMN and more."
      />,
    );
    const line = screen.getByText('The basics, the flowchart vocabulary, BPMN and more.').className;
    expect(line).not.toMatch(/truncate|line-clamp|whitespace-nowrap/);
    expect(line).toContain('text-pretty');
  });
});

// livehuddle's avatar palette draws its outfits, statuses and reactions with the flyout's own tiles.
describe('PictureTile and CardTile', () => {
  it('draws a picture tile at its own height, without a key cap while disabled', () => {
    render(
      <PictureTile
        aria-label="Hoodie"
        picture={<svg />}
        name="Hoodie"
        shortcut="H"
        active={false}
        disabled
        height="h-24"
      />,
    );
    const tile = screen.getByRole('button', { name: 'Hoodie' });
    expect(tile.className).toContain('h-24');
    expect(tile.className).toContain('cursor-not-allowed');
    expect(tile.querySelector('kbd')).toBeNull();
  });

  // Coordinator review of PR 2837: BPMN's "Sub-Proce..." and "Message F..." were cut off. A name wraps to two centred
  // lines, clamped there with no ellipsis, and keeps two lines' room so a row's tiles stay one height.
  it('wraps its name to two centred lines, clamped at two, at the tile’s one height', () => {
    render(
      <PictureTile aria-label="Sub-Process" picture={<svg />} name="Sub-Process" active={false} />,
    );
    const tile = screen.getByRole('button', { name: 'Sub-Process' });
    const name = screen.getByText('Sub-Process');
    expect(name.className).toMatch(/\bline-clamp-2\b/);
    expect(name.className).toMatch(/\bmin-h-\[2\.5em\]/);
    expect(name.className).toMatch(/\btext-center\b/);
    expect(name.className).not.toMatch(/\btruncate\b/);
    expect(name.className).not.toMatch(/\bwhitespace-nowrap\b/);
    expect(tile.className).toContain('h-[72px]');
  });

  it('puts an inline plate before the name, and leaves out a blurb it has none of', () => {
    render(
      <CardTile
        aria-label="Away"
        plate={<span data-testid="dot" />}
        inline
        name="Away"
        active
        trailing={<span data-testid="tick" />}
      />,
    );
    const card = screen.getByRole('button', { name: 'Away' });
    expect(card.className).toContain('bg-brand-50');
    // The dot sits in the name's line, not in a square of its own.
    expect(screen.getByTestId('dot').parentElement!.className).toContain('shrink-0');
    expect(card.querySelector('.line-clamp-2')).toBeNull();
    expect(screen.getByTestId('tick')).toBeTruthy();
  });

  it("hides a card's key cap on a touch screen, as a tile's", () => {
    render(
      <CardTile aria-label="Frame" plate={<svg />} name="Frame" shortcut="F" active={false} />,
    );
    const key = screen.getByRole('button', { name: 'Frame' }).querySelector('kbd')!;
    expect(key.parentElement!.className).toMatch(/\bpointer-coarse:hidden\b/);
  });

  it('frames a footer bar with the shared class', () => {
    render(<InfoFooter def={null} kit={kit} />);
    expect(document.querySelector('[data-flyout-footer]')!.className).toContain(
      FLYOUT_FOOTER_CLASS,
    );
  });
});

describe('FlyoutFooter lines', () => {
  it('stands one line shorter for a card gallery, its description clamped to one line', () => {
    const { container } = render(
      <FlyoutFooter
        item={{ name: 'Split', text: 'The headline beside a tall picture.' }}
        hint="Hint"
        lines={1}
      />,
    );
    const footer = container.querySelector<HTMLElement>('[data-flyout-footer]')!;
    expect(footer.style.height).toBe(`${FLYOUT_FOOTER_ONE_LINE_HEIGHT}px`);
    expect(screen.getByText('The headline beside a tall picture.').className).toMatch(
      /\bline-clamp-1\b/,
    );
  });

  it('keeps the same height at rest as with an item pointed at', () => {
    const { container } = render(
      <FlyoutFooter item={null} hint="Click one to add it." lines={1} />,
    );
    expect(container.querySelector<HTMLElement>('[data-flyout-footer]')!.style.height).toBe(
      `${FLYOUT_FOOTER_ONE_LINE_HEIGHT}px`,
    );
  });
});
