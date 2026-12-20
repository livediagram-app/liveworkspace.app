// @vitest-environment jsdom
// The Design panel's settings for one node (docs/specs/004-interface-design/site-editor.md "Design panel"): only those that
// apply to its type, each one a change at the shown breakpoint, a dot and Reset to Desktop where it has its own value,
// and typed words changing the canvas live as one undo step.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  overriddenKeys,
  resolveProps,
  type Breakpoint,
  type NodeProps,
  type SiteNode,
} from '@livesite/design/site';
import { blankSite } from '@livesite/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { NodeControls } from './NodeControls';

const live = { set: vi.fn(), end: vi.fn(), cancel: vi.fn() };
const set = vi.fn();
const reset = vi.fn();

function editorFor(node: SiteNode, bp: Breakpoint = 'desktop'): PropEditor {
  return {
    node,
    props: resolveProps(node, bp),
    bp,
    overridden: overriddenKeys(node, bp),
    set,
    reset,
    site: blankSite('Shop'),
    live,
  };
}
const node = (type: SiteNode['type'], props: NodeProps = {}, extra: Partial<SiteNode> = {}) =>
  ({ id: `n-${type}`, type, props, ...extra }) satisfies SiteNode;

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

/** Presses each choice of a group, returning what `set` heard for each. */
/** Each step of a size slider, from its first to its last: what each one sets. */
function slideEach(slider: HTMLElement) {
  const heard: unknown[] = [];
  const max = Number((slider as HTMLInputElement).max);
  for (let i = 0; i <= max; i++) {
    set.mockClear();
    // The input's own value moves away first, so a change to step i is a change even where i is the step shown.
    (slider as HTMLInputElement).value = String(i === 0 ? max : 0);
    fireEvent.change(slider, { target: { value: String(i) } });
    heard.push(set.mock.calls[0]?.[0]);
  }
  return heard;
}

function pressEach(group: HTMLElement) {
  const heard: unknown[] = [];
  for (const radio of within(group).getAllByRole('radio')) {
    set.mockClear();
    fireEvent.click(radio);
    heard.push(set.mock.calls[0]?.[0]);
  }
  return heard;
}

describe('words', () => {
  it('shows a text node’s words, style, alignment and no link', () => {
    render(<NodeControls editor={editorFor(node('text', { text: 'Hello' }))} />);
    expect(screen.getByRole('textbox', { name: 'Text' }).tagName).toBe('TEXTAREA');
    expect(screen.queryByText('Goes To')).toBeNull();
    fireEvent.change(screen.getByDisplayValue('Body'), { target: { value: 'h1' } });
    expect(set).toHaveBeenCalledWith({ textStyle: 'h1' });
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Align' }))).toEqual([
      { textAlign: 'start' },
      { textAlign: 'center' },
      { textAlign: 'end' },
    ]);
  });

  it('shows a button’s look and where it goes', () => {
    render(<NodeControls editor={editorFor(node('button', { text: 'Book' }))} />);
    expect(screen.getByRole('textbox', { name: 'Text' }).tagName).toBe('TEXTAREA');
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Look' }))).toEqual([
      { variant: 'primary' },
      { variant: 'secondary' },
      { variant: 'ghost' },
    ]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Link Kind' }), {
      target: { value: 'url' },
    });
    expect(set).toHaveBeenCalledWith({ link: { kind: 'url', url: 'https://' } });
  });

  it('shows a link its words and where it goes, not a look', () => {
    render(<NodeControls editor={editorFor(node('link', { text: 'More' }))} />);
    expect(screen.queryByRole('radiogroup', { name: 'Look' })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Link Kind' })).toBeTruthy();
  });
});

describe('typing words', () => {
  it('changes the canvas as it is typed, to Desktop’s base, and ends the edit on blur', () => {
    render(<NodeControls editor={editorFor(node('button', { text: 'Book' }), 'phone')} />);
    const field = screen.getByRole('textbox', { name: 'Text' });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: 'Book Now' } });
    expect(live.set).toHaveBeenCalledWith('text', { text: 'Book Now' }, true);
    fireEvent.blur(field);
    expect(live.end).toHaveBeenCalledWith('text', false);
    // Blurred with nothing typed: an unchanged edit.
    fireEvent.focus(field);
    fireEvent.blur(field);
    expect(live.end).toHaveBeenLastCalledWith('text', true);
  });

  it('puts the words back on Escape, and leaves the field on Enter in a one-line field', () => {
    render(<NodeControls editor={editorFor(node('button', { text: 'Book' }))} />);
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Text' });
    field.focus();
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: 'Oops' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(live.cancel).toHaveBeenCalledWith('text');
    expect(field.value).toBe('Book');
  });

  it('leaves a one-line field on Enter, but not while a word is being composed', () => {
    render(<NodeControls editor={editorFor(node('image'))} />);
    const field = screen.getByRole('textbox', { name: 'Picture Address' });
    field.focus();
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(document.activeElement).toBe(field);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(document.activeElement).not.toBe(field);
  });

  it('keeps Enter in a text box for a new line, and ends a typed edit if the field goes away', () => {
    const { unmount } = render(<NodeControls editor={editorFor(node('text', { text: 'a' }))} />);
    const field = screen.getByRole('textbox', { name: 'Text' });
    fireEvent.focus(field);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(live.end).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'ab' } });
    unmount();
    expect(live.end).toHaveBeenCalledWith('text', false);
  });

  it('follows a change made elsewhere while it is not being typed into', () => {
    const { rerender } = render(<NodeControls editor={editorFor(node('button', { text: 'A' }))} />);
    rerender(
      <NodeControls editor={editorFor({ ...node('button', { text: 'B' }), id: 'n-button' })} />,
    );
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Text' }).value).toBe('B');
  });
});

describe('a picture', () => {
  it('offers art while it has no address, and its size, width and shape', () => {
    render(<NodeControls editor={editorFor(node('image'))} />);
    fireEvent.change(screen.getByDisplayValue('Blob'), { target: { value: 'rings' } });
    expect(set).toHaveBeenCalledWith({ art: 'rings' });
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Size' }))).toEqual([
      { fit: 'cover' },
      { fit: 'contain' },
    ]);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Width' }))).toEqual([
      { imageWidth: undefined },
      { imageWidth: 320 },
    ]);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Shape' }))).toHaveLength(6);
    const address = screen.getByRole('textbox', { name: 'Picture Address' });
    fireEvent.change(address, { target: { value: '  https://x/p.png ' } });
    expect(live.set).toHaveBeenCalledWith('src', { src: 'https://x/p.png' }, undefined);
    fireEvent.change(address, { target: { value: '   ' } });
    expect(live.set).toHaveBeenLastCalledWith('src', { src: undefined }, undefined);
    fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
      target: { value: 'A loaf' },
    });
    expect(live.set).toHaveBeenLastCalledWith('alt', { alt: 'A loaf' }, undefined);
    fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
      target: { value: ' ' },
    });
    expect(live.set).toHaveBeenLastCalledWith('alt', { alt: undefined }, undefined);
  });

  it('hides art once it has an address, and sets a fixed width in whole pixels within bounds', () => {
    render(
      <NodeControls
        editor={editorFor(node('image', { src: 'https://x/p.png', imageWidth: 400 }))}
      />,
    );
    expect(screen.queryByDisplayValue('Blob')).toBeNull();
    const width = screen.getByRole('textbox', { name: 'Width in Pixels' });
    for (const [typed, patch] of [
      ['500.4', { imageWidth: 500 }],
      ['9999', { imageWidth: 1280 }],
      ['10', {}],
      ['abc', {}],
    ] as const) {
      fireEvent.change(width, { target: { value: typed } });
      expect(live.set).toHaveBeenLastCalledWith('imageWidth', patch, undefined);
    }
  });
});

describe('a stack and a section', () => {
  it('labels a stack’s directions with words of four letters or more, which the optical audit reads by their advance', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'row' }))} />);
    const labels = within(screen.getByRole('radiogroup', { name: 'Direction' }))
      .getAllByRole('radio')
      .map((r) => r.textContent);
    expect(labels).toEqual(['Stack', 'Rows', 'Grid']);
  });

  it('sets a stack’s direction, with three columns when it becomes a grid', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'column' }))} />);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Direction' }))).toEqual([
      { direction: 'column' },
      { direction: 'row' },
      { direction: 'grid', columns: 3 },
    ]);
    expect(screen.queryByRole('slider', { name: 'Columns' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Heights' })).toBeNull();
  });

  it('keeps a grid’s own columns, and offers its columns and heights', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'grid', columns: 2 }))} />);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Direction' }))[2]).toEqual({
      direction: 'grid',
    });
    expect(slideEach(screen.getByRole('slider', { name: 'Columns' }))).toHaveLength(6);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Heights' }))).toEqual([
      { equalHeight: undefined },
      { equalHeight: true },
    ]);
  });

  it('offers a row its order and, on Phone, its layout', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'row' }), 'phone')} />);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Order' }))).toEqual([
      { reverse: undefined },
      { reverse: true },
    ]);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'On Phone' }))).toEqual([
      { phoneLayout: 'stack' },
      { phoneLayout: 'swipe' },
      { phoneLayout: 'two-up' },
    ]);
  });

  it('gives a stack gap, padding, background and corners', () => {
    render(<NodeControls editor={editorFor(node('stack'))} />);
    expect(slideEach(screen.getByRole('slider', { name: 'Gap' }))).toHaveLength(7);
    expect(slideEach(screen.getByRole('slider', { name: 'Padding' }))).toHaveLength(7);
    expect(slideEach(screen.getByRole('slider', { name: 'Corners' }))).toEqual([
      { radius: 'none' },
      { radius: 'theme' },
      { radius: 'pill' },
    ]);
    const background = screen.getByRole('radiogroup', { name: 'Background' });
    fireEvent.click(within(background).getAllByRole('radio')[1]!);
    expect(set).toHaveBeenLastCalledWith({ background: { token: expect.any(String) } });
    fireEvent.click(within(background).getByRole('radio', { name: 'Auto' }));
    expect(set).toHaveBeenLastCalledWith({ background: undefined });
  });

  it('gives a section spacing and width in place of padding, and its main row’s phone layout', () => {
    const main = editorFor(node('stack', { direction: 'row' }, { name: 'Cards' }), 'phone');
    render(<NodeControls editor={editorFor(node('section'), 'phone')} main={main} />);
    expect(screen.queryByRole('slider', { name: 'Padding' })).toBeNull();
    expect(slideEach(screen.getByRole('slider', { name: 'Spacing' })).length).toBeGreaterThan(1);
    expect(slideEach(screen.getByRole('slider', { name: 'Width' }))).toEqual([
      { width: 'narrow' },
      { width: 'normal' },
      { width: 'wide' },
      { width: 'full' },
    ]);
    expect(screen.getByText('Lays out its cards on a phone.')).toBeTruthy();
  });

  it('leaves a section’s phone layout out on Desktop and without a main row', () => {
    const { unmount } = render(
      <NodeControls editor={editorFor(node('section'))} main={editorFor(node('stack'))} />,
    );
    expect(screen.queryByRole('radiogroup', { name: 'On Phone' })).toBeNull();
    unmount();
    render(<NodeControls editor={editorFor(node('section'), 'phone')} main={null} />);
    expect(screen.queryByRole('radiogroup', { name: 'On Phone' })).toBeNull();
  });
});

describe('colour and visibility', () => {
  it('sets a text colour for text, an icon and a box, not a picture', () => {
    render(<NodeControls editor={editorFor(node('text'))} />);
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Text Colour' })).getAllByRole('radio')[2]!,
    );
    expect(set).toHaveBeenLastCalledWith({ color: { token: expect.any(String) } });
    cleanup();
    render(<NodeControls editor={editorFor(node('image'))} />);
    expect(screen.queryByRole('radiogroup', { name: 'Text Colour' })).toBeNull();
  });

  it('hides at Desktop with nothing left behind when shown again, and at another size keeps the false', () => {
    const { unmount } = render(<NodeControls editor={editorFor(node('text'))} />);
    expect(screen.getByText('Show')).toBeTruthy();
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Show' }))).toEqual([
      { hidden: undefined },
      { hidden: true },
    ]);
    unmount();
    render(<NodeControls editor={editorFor(node('text'), 'tablet')} />);
    expect(screen.getByText('Show at Tablet')).toBeTruthy();
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Show' }))).toEqual([
      { hidden: false },
      { hidden: true },
    ]);
  });

  it('marks a setting that has its own value here, and resets it to Desktop', () => {
    const n = node(
      'text',
      { textAlign: 'start' },
      { overrides: { phone: { textAlign: 'center' } } },
    );
    render(<NodeControls editor={editorFor(n, 'phone')} />);
    expect(screen.getByRole('img', { name: 'Own setting here' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to Desktop' }));
    expect(reset).toHaveBeenCalledWith('textAlign');
  });

  it('shows no own-setting mark on Desktop', () => {
    render(<NodeControls editor={editorFor(node('text', { textAlign: 'center' }))} />);
    expect(screen.queryByRole('img', { name: 'Own setting here' })).toBeNull();
  });
});
