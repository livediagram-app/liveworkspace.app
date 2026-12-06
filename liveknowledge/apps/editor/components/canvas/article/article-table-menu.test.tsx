// @vitest-environment jsdom
// docs/specs/007-editor/article-pages.md "The page toolbar" (its Table menu).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TABLE_ENTRIES, TablePanel } from './page-toolbar-table';

afterEach(cleanup);

describe('the Table menu', () => {
  it('runs each entry, the header row a switch, an entry that cannot run unavailable', () => {
    const onCommand = vi.fn();
    render(
      <TablePanel
        header
        blockedOf={(name) => (name === 'rowAbove' ? 'The header row stays first' : null)}
        onCommand={onCommand}
      />,
    );
    const items = [...document.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]')];
    expect(items.map((i) => i.textContent)).toEqual(TABLE_ENTRIES.map((e) => e.label));
    const above = screen.getByRole('menuitem', { name: 'Insert Row Above' });
    expect(above.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(above);
    expect(onCommand).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Insert Column Right' }));
    expect(onCommand).toHaveBeenCalledWith('colRight');
    const header = screen.getByRole('menuitemcheckbox', { name: 'Header Row' });
    expect(header.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(header);
    expect(onCommand).toHaveBeenCalledWith('header');
    expect(screen.getByRole('menuitem', { name: 'Delete Table' }).className).toContain('rose');
  });
});
