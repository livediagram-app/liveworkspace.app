// @vitest-environment jsdom
// liveplanner's corner as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are
// tools"; Work Tracker 1845): Card Types and the Trash are Tools items pinned by default where their buttons showed,
// and an Editor's alone (Thomas, 2026-12-15: "I also wanted Card Types to be a tool, but only show it to Editors";
// docs/specs/026-plan/item-types.md "Share roles"); Board on a Board tab.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClusterToolButton } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { planCornerTools, type PlanCornerToolsInput } from './plan-corner-tools';

const plan = {
  draggingItemId: null as string | null,
  items: new Map([['a', { id: 'a', fields: { status: 'trash' } }]]) as Map<string, unknown>,
};
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => plan }));

afterEach(cleanup);

const base: PlanCornerToolsInput = {
  editor: true,
  tabShowsCards: true,
  trashCount: 1,
  phone: false,
  configurable: null,
  openPanel: null,
  configuring: false,
  onTogglePanel: () => {},
  onConfigure: () => {},
};
const ids = (input: Partial<PlanCornerToolsInput>) =>
  planCornerTools({ ...base, ...input }).map((t) => t.id);

// The roles as CanvasChrome hands them: `editor` is an Editor; a Participant, a Viewer and a link visitor are not.
const ROLES = { Editor: true, Participant: false, Viewer: false, 'link visitor': false } as const;

describe('Card Types and the Trash, by role', () => {
  it.each(Object.entries(ROLES))('%s', (_role, editor) => {
    const tools = ids({ editor });
    if (editor) expect(tools).toEqual(['plan-trash', 'card-types']);
    else {
      expect(tools).not.toContain('card-types');
      expect(tools).not.toContain('plan-trash');
    }
  });

  it('offers Board to whoever the board lets set it up, apart from Card Types', () => {
    expect(ids({ editor: false, configurable: 'board' })).toEqual(['board-settings']);
  });

  // docs/specs/026-plan/configure.md "Where it opens": a Sheet, Form or Dashboard tab's own Configure tool.
  it.each([
    ['sheet', 'sheet-settings', 'Sheet', 'configure-sheet'],
    ['form', 'form-settings', 'Form', 'configure-form'],
    ['dashboard', 'dashboard-settings', 'Dashboard', 'configure-dashboard'],
  ] as const)('offers the %s tab its own Configure tool', (kind, id, label, tour) => {
    const [tool] = planCornerTools({ ...base, editor: false, configurable: kind });
    expect(tool?.id).toBe(id);
    expect(tool?.label).toBe(label);
    expect(tool?.segment?.dataTourId).toBe(tour);
  });
});

describe('where they are offered and pinned', () => {
  it('offers neither while the tab shows no cards', () => {
    expect(ids({ tabShowsCards: false })).toEqual([]);
  });

  it('offers the Trash only while it holds a card', () => {
    expect(ids({ trashCount: 0 })).toEqual(['card-types']);
  });

  it('pins every tool by default where its button showed, the Trash only off a phone', () => {
    const desk = planCornerTools({ ...base, configurable: 'board' });
    expect(desk.map((t) => [t.id, t.pinnedByDefault ?? true])).toEqual([
      ['plan-trash', true],
      ['card-types', true],
      ['board-settings', true],
    ]);
    const phone = planCornerTools({ ...base, phone: true });
    expect(phone.find((t) => t.id === 'plan-trash')?.pinnedByDefault).toBe(false);
    expect(phone.find((t) => t.id === 'card-types')?.pinnedByDefault ?? true).toBe(true);
  });

  it('counts the Trash’s cards for Tools', () => {
    expect(planCornerTools({ ...base, trashCount: 4 })[0]?.count?.value).toBe(4);
  });
});

describe('their buttons', () => {
  it('open Card Types and the Trash through the dock, and Board its settings', () => {
    const onTogglePanel = vi.fn();
    const onConfigure = vi.fn();
    const tools = planCornerTools({
      ...base,
      configurable: 'board',
      openPanel: 'card-types',
      onTogglePanel,
      onConfigure,
    });
    render(
      <>
        {tools.map((t) => (
          <ClusterToolButton key={t.id} tool={t} />
        ))}
      </>,
    );
    const types = screen.getByRole('button', { name: 'Open Card Types' });
    expect(types.getAttribute('data-tour-id')).toBe('card-types');
    expect(types.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(types);
    expect(onTogglePanel).toHaveBeenCalledWith('card-types', types);
    const trash = screen.getByRole('button', { name: 'Open the Trash, 1 card' });
    fireEvent.click(trash);
    expect(onTogglePanel).toHaveBeenCalledWith('plan-trash', trash);
    fireEvent.click(screen.getByRole('button', { name: 'Board' }));
    expect(onConfigure).toHaveBeenCalled();
  });
});
