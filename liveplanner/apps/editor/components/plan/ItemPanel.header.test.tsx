// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import { ItemPanel } from './ItemPanel';

const env = vi.hoisted(() => ({ mobile: false, ai: true }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.mobile,
}));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => env.ai }));
vi.mock('@/app/project/[id]/EditorContext', async (orig) => ({
  ...(await orig<typeof import('@/app/project/[id]/EditorContext')>()),
  useOptionalEditorContext: () => ({ accountUserId: 'u', activeTab: { kind: 'board' } }),
}));
// The composer's Ask AI half loads when it is asked for and needs the whole editor: left real, it failed whichever
// test was running when a slow run finished loading it.
vi.mock('./card-layouts/CardAskAi', () => ({ default: () => <p>Plan AI is here</p> }));

// docs/specs/026-plan/plan-board.md "Header" and "status pill", close-button.md "The ⋯ menu, inside the pill"
// (Work Tracker 2012): the ⋯ sits inside the Help and close pill on a desktop and a phone; a phone's Ask AI is the
// menu's first row, its type picker its glyph, Flagged its flag; a desktop keeps its Ask AI button.

afterEach(() => {
  cleanup();
  env.mobile = false;
  env.ai = true;
});

const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const CARD: Item = {
  id: 't',
  type: 'task',
  key: 4,
  rank: 'i',
  fields: { title: 'Ship it', flagged: true },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};

function panel(onClose = vi.fn(), item: Item = CARD) {
  const noop = vi.fn();
  render(
    <ItemPanel
      item={item}
      types={ITEM_TYPES}
      statuses={[]}
      people={[]}
      labels={new Map()}
      canEdit
      onSave={noop}
      onPatch={noop}
      onType={noop}
      onOpenItem={noop}
      onTrash={noop}
      onDuplicate={noop}
      onFlag={noop}
      onArchive={noop}
      onClose={onClose}
      trail={[item]}
      statusNames={new Map()}
    />,
  );
  return onClose;
}

const pill = () => document.querySelector<HTMLElement>('[data-header-close-well]')!;

describe('the card panel header', () => {
  for (const mobile of [false, true])
    it(`puts the ⋯ inside the pill, between Help and Close, ${mobile ? 'on a phone' : 'on a desktop'}`, () => {
      env.mobile = mobile;
      panel();
      const more = screen.getByRole('button', { name: 'More for T-4' });
      expect(pill().contains(more)).toBe(true);
      const parts = [...pill().querySelectorAll('[data-header-well-part]')].map(
        (p) => (p as HTMLElement).dataset.headerWellPart,
      );
      expect(parts).toEqual(['help', 'menu', 'close']);
      // No loose ⋯ beside it.
      expect(screen.getAllByRole('button', { name: /^More for/ })).toHaveLength(1);
    });

  it('keeps Ask AI in a desktop’s header, and out of its menu', () => {
    panel();
    const ask = screen.getByRole('button', { name: 'Ask AI about T-4' });
    expect(pill().contains(ask)).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'More for T-4' }));
    expect(screen.queryByRole('menuitem', { name: /Ask AI/ })).toBeNull();
  });

  it('moves a phone’s Ask AI into the ⋯ menu, first, and it opens Ask AI', async () => {
    env.mobile = true;
    panel();
    expect(screen.queryByRole('button', { name: 'Ask AI about T-4' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More for T-4' }));
    const rows = await screen.findAllByRole('menuitem');
    expect(rows[0]!.textContent).toBe('Ask AI about T-4');
    fireEvent.click(rows[0]!);
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(await screen.findByText('Plan AI is here')).toBeTruthy();
  });

  it('has no Ask AI row on a phone with AI off', () => {
    env.mobile = true;
    env.ai = false;
    panel();
    fireEvent.click(screen.getByRole('button', { name: 'More for T-4' }));
    expect(screen.queryByRole('menuitem', { name: /Ask AI/ })).toBeNull();
  });

  it('shows a phone the type’s glyph and Flagged’s flag, their names kept for screen readers', () => {
    env.mobile = true;
    panel();
    const dialog = screen.getByRole('dialog');
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    const typeName = within(dialog).getAllByText(task.label)[0]!;
    expect(typeName.className).toContain('sr-only');
    expect(within(dialog).getByText('Flagged').className).toContain('sr-only');
  });

  it('shows a desktop the type’s and Flagged’s names', () => {
    panel();
    const dialog = screen.getByRole('dialog');
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    expect(within(dialog).getAllByText(task.label)[0]!.className).not.toContain('sr-only');
    expect(within(dialog).getByText('Flagged').className).not.toContain('sr-only');
  });

  it('closes the open menu on Escape and leaves the panel open', async () => {
    const onClose = panel();
    fireEvent.click(screen.getByRole('button', { name: 'More for T-4' }));
    const rows = await screen.findAllByRole('menuitem');
    fireEvent.keyDown(rows[0]!, { key: 'Escape' });
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});
