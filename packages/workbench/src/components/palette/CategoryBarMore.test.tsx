// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryBarMore, MORE_CATEGORIES_LABEL } from './CategoryBarMore';

// docs/specs/007-editor/toolbar-layout.md "The strip's room": More lists the folded categories; choosing one opens its
// flyout under More.

afterEach(cleanup);

const folded = [
  { id: 'charts', label: 'Charts', icon: <svg /> },
  { id: 'icons', label: 'Icons', icon: <svg /> },
];

function setup(active = false) {
  const props = {
    register: vi.fn(),
    onOpenMenu: vi.fn(),
    onChoose: vi.fn(),
    onKeyDown: vi.fn(),
  };
  render(<CategoryBarMore folded={folded} active={active} {...props} />);
  return { ...props, button: screen.getByRole('button', { name: MORE_CATEGORIES_LABEL }) };
}

describe('CategoryBarMore', () => {
  it('registers itself with the bar and lists the folded categories on a press', () => {
    const { button, register, onOpenMenu, onChoose } = setup();
    expect(register).toHaveBeenCalledWith(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onOpenMenu).toHaveBeenCalled();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Icons' }));
    expect(onChoose).toHaveBeenCalledWith('icons', true);
    expect(screen.queryByRole('menuitem', { name: 'Icons' })).toBeNull();
  });

  it('opens on Down, hands the other keys to the bar, and closes on a second press', () => {
    const { button, onKeyDown } = setup();
    fireEvent.keyDown(button, { key: 'ArrowLeft' });
    expect(onKeyDown).toHaveBeenCalled();
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Charts' })).toBeTruthy();
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('carries the open marker while a folded category is open', () => {
    const { button } = setup(true);
    expect(button.querySelector('.opacity-100')).toBeTruthy();
  });

  it('names itself while labelled, and lists its groups under their names with a count', () => {
    render(
      <CategoryBarMore
        labelled
        folded={[
          ...folded,
          { id: 'docs', label: 'Docs', icon: <svg />, section: 'Connected' },
          { id: 'saved', label: 'Saved', icon: <svg />, section: 'Yours', count: 3 },
        ]}
        active={false}
        register={vi.fn()}
        onOpenMenu={vi.fn()}
        onChoose={vi.fn()}
      />,
    );
    const button = screen.getByRole('button', { name: MORE_CATEGORIES_LABEL });
    expect(button.textContent).toContain(MORE_CATEGORIES_LABEL);
    fireEvent.click(button);
    const menu = screen.getByRole('menu');
    expect(menu.textContent).toMatch(/Connected.*Docs.*Yours.*Saved.*3/);
    expect(screen.getByRole('menuitem', { name: /Saved/ }).textContent).toContain('3');
  });
});

// Work Tracker 2181: a strip too narrow for its quick tools lists them here, ahead of the categories.
describe('the quick tools in More', () => {
  const tools = (active = false) => [
    { id: 'pen', label: 'Shape Pen', icon: <svg />, shortcut: '6', active, onChoose: vi.fn() },
    { id: 'image', label: 'Image', icon: <svg />, active: false, onChoose: vi.fn() },
  ];
  const show = (list: ReturnType<typeof tools>, categories = folded) => {
    render(
      <CategoryBarMore
        folded={categories}
        tools={list}
        active={false}
        register={vi.fn()}
        onOpenMenu={vi.fn()}
        onChoose={vi.fn()}
      />,
    );
    return screen.getByRole('button', { name: MORE_CATEGORIES_LABEL });
  };

  it('come first, each with its key, parted from the categories', () => {
    fireEvent.click(show(tools()));
    expect(
      screen.getAllByRole('menuitem').map((row) => row.getAttribute('aria-keyshortcuts')),
    ).toEqual(['6', null, null, null]);
    // The key is drawn for the eye alone: the row's name is the tool's.
    expect(screen.getByRole('menuitem', { name: 'Shape Pen' }).textContent).toContain('6');
    expect(screen.getByRole('menu').textContent).toMatch(/Shape Pen.*Image.*Charts.*Icons/);
  });

  it('do what their tile does, and close the list', () => {
    const list = tools();
    const button = show(list, []);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Shape Pen' }));
    expect(list[0]!.onChoose).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('light More while one is in use', () => {
    expect(show(tools()).className).not.toContain('bg-brand-100');
    cleanup();
    expect(show(tools(true)).className).toContain('bg-brand-100');
  });
});
