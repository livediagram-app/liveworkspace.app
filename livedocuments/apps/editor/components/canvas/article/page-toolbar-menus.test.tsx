// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { selectionStateOf } from '@/lib/article/article-commands';
import { blocksToDoc } from '@/lib/article/article-convert';
import { EditorState } from 'prosemirror-state';
import { LinkField } from './page-toolbar-menus';
import { MorePanel, StylePanel } from './page-toolbar-panels';

// docs/specs/007-editor/article-pages.md "The page toolbar": its menus' entries and its link field.
afterEach(cleanup);
const selection = selectionStateOf(
  EditorState.create({
    doc: blocksToDoc([{ id: 'p', type: 'paragraph', runs: [{ text: 'Words' }] }]),
  }),
);

describe('what a menu entry is called to a screen reader', () => {
  it('is a tick for a format of its own, and a plain entry for an action', () => {
    render(<MorePanel selection={selection} onAction={vi.fn()} />);
    const format = screen.getByRole('menuitemcheckbox', { name: /Strikethrough/ });
    expect(format.getAttribute('aria-checked')).toBe('false');
    expect(
      screen.getByRole('menuitem', { name: /Clear Formatting/ }).hasAttribute('aria-checked'),
    ).toBe(false);
  });

  it('is one of a set for a style', () => {
    render(<StylePanel selection={selection} onStyle={vi.fn()} />);
    expect(screen.getAllByRole('menuitemradio', { checked: true })).toHaveLength(1);
  });
});

describe('the link field', () => {
  const type = (value: string) => {
    const onApply = vi.fn();
    const { unmount } = render(
      <LinkField initial="" onApply={onApply} onRemove={null} onCancel={vi.fn()} />,
    );
    const field = screen.getByLabelText<HTMLInputElement>('Link address');
    fireEvent.change(field, { target: { value } });
    fireEvent.submit(field.form!);
    const said = field.validationMessage;
    unmount();
    return { href: onApply.mock.calls[0]?.[0] as string | undefined, said };
  };

  it.each([
    ['example.com', 'https://example.com'],
    ['a@example.com', 'mailto:a@example.com'],
    ['HTTP://example.com', 'HTTP://example.com'],
    ['myserver:3000/page', 'https://myserver:3000/page'],
    ['example.com:8080', 'https://example.com:8080'],
  ])('takes %s as %s', (value, href) => {
    expect(type(value)).toEqual({ href, said: '' });
  });

  it.each(['tel:+44 20 7946 0000', 'tel:02079460000', 'file:///a.txt', '/pricing', '#top'])(
    'says %s is no address it keeps',
    (value) => {
      const { href, said } = type(value);
      expect(href).toBeUndefined();
      expect(said).not.toBe('');
    },
  );
});
