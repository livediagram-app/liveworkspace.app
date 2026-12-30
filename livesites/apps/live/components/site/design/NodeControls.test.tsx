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
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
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
    // Style is a list of the site's text styles, each drawn in its own face.
    // Each field's label is inside its control, never a row above it.
    expect(document.querySelector('[data-field="Text"] [data-inside-label]')!.textContent).toBe(
      'Text',
    );
    expect(document.querySelector('[data-field="Align"] [data-inside-label]')!.textContent).toBe(
      'Align',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Style: Body' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Text Style' })).getByRole('option', {
        name: 'Heading 1',
      }),
    );
    expect(set).toHaveBeenCalledWith({ textStyle: 'h1' });
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Align' }))).toEqual([
      { textAlign: 'start' },
      { textAlign: 'center' },
      { textAlign: 'end' },
    ]);
  });

  it('shows a button’s look and where it goes', () => {
    render(<NodeControls editor={editorFor(node('button', { text: 'Book' }))} />);
    // A button's words are one line.
    expect(screen.getByRole('textbox', { name: 'Text' }).tagName).toBe('INPUT');
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Look' }))).toEqual([
      { variant: 'primary' },
      { variant: 'secondary' },
      { variant: 'ghost' },
    ]);
    const goesTo = screen.getByRole('radiogroup', { name: 'Goes To' });
    // The panel's one choice control (PictureChoice, as Look and Hover are): its tiles named inside them.
    expect(within(goesTo).getByRole('radio', { name: 'None' }).textContent).toBe('None');
    expect(within(goesTo).getByRole('radio', { name: 'None' }).className).toContain('rounded-md');
    expect(goesTo.className).toContain('bg-slate-100');
    fireEvent.click(within(goesTo).getByRole('radio', { name: 'Website' }));
    expect(set).toHaveBeenLastCalledWith({ link: { kind: 'url', url: '' } });
    fireEvent.click(within(goesTo).getByRole('radio', { name: 'Page' }));
    expect(set).toHaveBeenLastCalledWith({ link: { kind: 'page', pageId: expect.any(String) } });
    fireEvent.click(within(goesTo).getByRole('radio', { name: 'Email' }));
    expect(set).toHaveBeenLastCalledWith({ link: { kind: 'email', email: '' } });
  });

  it('adds a new page from the page list and points the link at it', async () => {
    const linkToNewPage = vi.fn();
    const site = blankSite('Shop');
    const n = node('button', { text: 'Book', link: { kind: 'page', pageId: site.pages[0]!.id } });
    render(<NodeControls editor={{ ...editorFor(n), site, linkToNewPage }} />);
    const pick = screen.getByRole('combobox', { name: 'Page' });
    expect(within(pick).getByRole('option', { name: 'New Page…' })).toBeTruthy();
    fireEvent.change(pick, { target: { value: '__new-page' } });
    const name = await screen.findByRole('textbox', { name: 'Title' });
    // Cancel puts the list back and adds nothing.
    fireEvent.keyDown(name, { key: 'Escape' });
    expect(await screen.findByRole('combobox', { name: 'Page' })).toBeTruthy();
    expect(linkToNewPage).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Page' }), {
      target: { value: '__new-page' },
    });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Title' }), {
      target: { value: 'Menu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    expect(linkToNewPage).toHaveBeenCalledWith('Menu');
    expect(set).not.toHaveBeenCalled();
  });

  it('offers no New Page without a way to add one', () => {
    const site = blankSite('Shop');
    const n = node('button', { text: 'Book', link: { kind: 'page', pageId: site.pages[0]!.id } });
    render(<NodeControls editor={{ ...editorFor(n), site }} />);
    const pick = screen.getByRole('combobox', { name: 'Page' });
    fireEvent.change(pick, { target: { value: site.pages[0]!.id } });
    expect(within(pick).queryByRole('option', { name: 'New Page…' })).toBeNull();
  });

  it('shows a link its words and where it goes, not a look', () => {
    render(<NodeControls editor={editorFor(node('link', { text: 'More' }))} />);
    expect(screen.queryByRole('radiogroup', { name: 'Look' })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Goes To' })).toBeTruthy();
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
    render(<NodeControls editor={editorFor(node('button', { text: 'Book' }))} />);
    const field = screen.getByRole('textbox', { name: 'Text' });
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
  it('shows its built-in picture with Replace, its alt text, fit, shape and width', () => {
    render(<NodeControls editor={editorFor(node('image', { art: 'rings' }))} />);
    expect(screen.getByText('Built In')).toBeTruthy();
    expect(screen.getByText('Rings')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Fit' }))).toEqual([
      { fit: 'cover' },
      { fit: 'contain' },
    ]);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Shape' }))).toHaveLength(6);
    const widths = slideEach(screen.getByRole('slider', { name: 'Width' }));
    expect(widths[0]).toEqual({ imageWidth: undefined });
    expect(widths.at(-1)).toEqual({ imageWidth: 1280 });
    fireEvent.change(screen.getByRole('textbox', { name: 'Alt Text' }), {
      target: { value: 'A loaf' },
    });
    expect(live.set).toHaveBeenLastCalledWith('alt', { alt: 'A loaf' }, undefined);
    fireEvent.change(screen.getByRole('textbox', { name: 'Alt Text' }), {
      target: { value: ' ' },
    });
    expect(live.set).toHaveBeenLastCalledWith('alt', { alt: undefined }, undefined);
  });

  it('names a built-in picture no longer in the registry by the default, never nothing', () => {
    render(<NodeControls editor={editorFor(node('image', { art: 'retired' as never }))} />);
    expect(screen.getByText('Shapes')).toBeTruthy();
  });

  it('takes a web address under Use a Link, and removes a picture back to its built-in one', () => {
    render(
      <NodeControls
        editor={editorFor(node('image', { src: 'https://x/p.png', imageWidth: 300 }))}
      />,
    );
    expect(screen.getByText('From a Link')).toBeTruthy();
    // A width that is not a step reads as the nearest one.
    expect(screen.getByRole('slider', { name: 'Width' }).getAttribute('aria-valuetext')).toBe(
      '320, px',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use a Link' }));
    const address = screen.getByRole('textbox', { name: 'Picture Link' });
    fireEvent.change(address, { target: { value: '  https://x/q.png ' } });
    expect(live.set).toHaveBeenLastCalledWith('src', { src: 'https://x/q.png' }, undefined);
    fireEvent.change(address, { target: { value: '   ' } });
    expect(live.set).toHaveBeenLastCalledWith('src', { src: undefined }, undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(set).toHaveBeenLastCalledWith({ src: undefined });
  });
});

describe('a stack and a section', () => {
  it('draws a stack’s directions as pictures, named for a screen reader, its label inside the row', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'row' }))} />);
    const radios = within(screen.getByRole('radiogroup', { name: 'Direction' })).getAllByRole(
      'radio',
    );
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Stack',
      'Side by Side',
      'Grid',
    ]);
    expect(radios.map((r) => r.textContent)).toEqual(['', '', '']);
    expect(
      document.querySelector('[data-field="Direction"] [data-inside-label]')!.textContent,
    ).toBe('Direction');
    expect(document.querySelector('[data-field="Direction"] [data-field-readout]')).toBeNull();
  });

  it('sets a stack’s direction, with three columns when it becomes a grid', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'column' }))} />);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Direction' }))).toEqual([
      { direction: 'column' },
      { direction: 'row' },
      { direction: 'grid', columns: 3 },
    ]);
    expect(screen.queryByRole('slider', { name: 'Columns' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'More Layout' })).toBeNull();
  });

  it('keeps a grid’s own columns, and offers its columns and heights', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'grid', columns: 2 }))} />);
    expect(pressEach(screen.getByRole('radiogroup', { name: 'Direction' }))[2]).toEqual({
      direction: 'grid',
    });
    expect(slideEach(screen.getByRole('slider', { name: 'Columns' }))).toHaveLength(6);
    // Equal Heights waits under More Layout; a grid has no Reverse Order.
    fireEvent.click(screen.getByRole('button', { name: 'More Layout' }));
    expect(screen.queryByRole('switch', { name: 'Reverse Order' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Equal Heights' }));
    expect(set).toHaveBeenLastCalledWith({ equalHeight: true });
  });

  it('offers a row its order and, on Phone, its layout', () => {
    render(<NodeControls editor={editorFor(node('stack', { direction: 'row' }), 'phone')} />);
    fireEvent.click(screen.getByRole('button', { name: 'More Layout' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Reverse Order' }));
    expect(set).toHaveBeenLastCalledWith({ reverse: true });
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
    const openBackground = () =>
      fireEvent.click(screen.getByRole('button', { name: /^Background Colour: / }));
    openBackground();
    const theme = screen.getByRole('group', { name: 'Theme Palette' });
    fireEvent.click(within(theme).getAllByRole('button')[1]!);
    expect(set).toHaveBeenLastCalledWith({ background: { token: expect.any(String) } });
    openBackground();
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(set).toHaveBeenLastCalledWith({ background: undefined });
    openBackground();
    const standard = screen.getByRole('group', { name: 'Dark' });
    fireEvent.click(within(standard).getAllByRole('button')[0]!);
    expect(set).toHaveBeenLastCalledWith({
      background: { hex: expect.stringMatching(/^#[0-9a-f]{6}$/) },
    });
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
      { width: 'wider' },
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
    fireEvent.click(screen.getByRole('button', { name: /^Text Colour: / }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Theme Palette' })).getAllByRole('button')[2]!,
    );
    expect(set).toHaveBeenLastCalledWith({ color: { token: expect.any(String) } });
    cleanup();
    render(<NodeControls editor={editorFor(node('image'))} />);
    expect(screen.queryByRole('button', { name: /^Text Colour: / })).toBeNull();
  });

  it('hides at Desktop with nothing left behind when shown again, and at another size keeps the false', () => {
    const { unmount } = render(<NodeControls editor={editorFor(node('text'))} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Show on Desktop' }));
    expect(set).toHaveBeenLastCalledWith({ hidden: true });
    unmount();
    render(<NodeControls editor={editorFor(node('text', { hidden: true }))} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Show on Desktop' }));
    expect(set).toHaveBeenLastCalledWith({ hidden: undefined });
    cleanup();
    render(<NodeControls editor={editorFor(node('text', { hidden: true }), 'tablet')} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Show on Tablet' }));
    expect(set).toHaveBeenLastCalledWith({ hidden: false });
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
