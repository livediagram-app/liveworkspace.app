// @vitest-environment jsdom
// A form field's Field group (docs/specs/004-interface-design/site-editor.md "Right panel", Field): Label, Kind and
// Placeholder, each labelled inside its control.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overriddenKeys, resolveProps, type SiteNode } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { FieldControls } from './FieldControls';

afterEach(cleanup);

function editorFor(node: SiteNode) {
  const set = vi.fn();
  const live = { set: vi.fn(), end: vi.fn(), cancel: vi.fn() };
  const editor: PropEditor = {
    node,
    props: resolveProps(node, 'desktop'),
    bp: 'desktop',
    overridden: overriddenKeys(node, 'desktop'),
    set,
    reset: vi.fn(),
    site: blankSite('Shop'),
    live,
  };
  return { editor, set, live };
}

const field: SiteNode = {
  id: 'f1',
  type: 'field',
  props: { text: 'Your name', placeholder: 'Sam', fieldKind: 'text' },
};

describe('Field', () => {
  it('shows the label, kind and placeholder, labelled inside their controls', () => {
    render(<FieldControls editor={editorFor(field).editor} />);
    expect(screen.getByRole('textbox', { name: 'Label' })).toHaveProperty('value', 'Your name');
    expect(screen.getByRole('textbox', { name: 'Example' })).toHaveProperty('value', 'Sam');
    const kind = screen.getByRole('radiogroup', { name: 'Kind' });
    expect(
      within(kind)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['Text', 'Email', 'Long Text']);
    expect(within(kind).getByRole('radio', { name: 'Text' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    for (const name of ['Label', 'Kind', 'Example'])
      expect(
        document.querySelector(`[data-field="${name}"] [data-inside-label]`)!.textContent,
      ).toBe(name);
  });

  it('sets the kind', () => {
    const { editor, set } = editorFor(field);
    render(<FieldControls editor={editor} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Long Text' }));
    expect(set).toHaveBeenCalledWith({ fieldKind: 'textarea' });
  });

  it('types the example (placeholder) live', () => {
    const { editor, live } = editorFor(field);
    render(<FieldControls editor={editor} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Example' }), {
      target: { value: 'Sam Whitfield' },
    });
    expect(live.set).toHaveBeenCalled();
  });
});
