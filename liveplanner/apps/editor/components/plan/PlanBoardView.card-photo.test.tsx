// @vitest-environment jsdom

// Add from Photo as the board wires it (docs/specs/026-plan/card-from-photo.md "Where it starts"): the camera button
// in each cell's + Add Card row for exactly who may add cards, in the editor only; a press opens the dialog for that
// cell; an image dropped on a cell's empty space opens it with the photo, a drop on a card or of a file that isn't an
// image doesn't; No AI keeps it; an Offline plan and an offline browser dim it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { PlanBoardView } from './PlanBoardView';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';

const env = vi.hoisted(() => ({ editor: true, aiOn: true, online: true, offlinePlan: false }));
vi.mock('@/app/project/[id]/EditorContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/project/[id]/EditorContext')>()),
  useOptionalEditorContext: () => (env.editor ? {} : null),
}));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => env.aiOn }));
vi.mock('@liveworkspace/workbench/hooks/ui/useOnline', () => ({ useOnline: () => env.online }));
vi.mock('@/hooks/persistence/useIsOfflineProject', () => ({
  useIsOfflineProject: () => env.offlinePlan,
}));
// The dialog itself has its own tests (card-photo/CardPhotoDialog.test.tsx): here, where it opens and with what.
vi.mock('@/components/card-photo/CardPhotoHost', () => ({
  CardPhotoHost: ({ at }: { at: { status: string; firstTypeId: string; file?: File } | null }) =>
    at ? (
      <div data-photo-host={at.status} data-photo-type={at.firstTypeId}>
        {at.file?.name ?? 'no file'}
      </div>
    ) : null,
}));

beforeEach(() => {
  env.editor = true;
  env.aiOn = true;
  env.online = true;
  env.offlinePlan = false;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card: Item = {
  id: 'i1',
  key: 1,
  type: 'task',
  fields: { title: 'Write the plan', status: 'todo' },
  rank: 'a0',
  createdAt: 0,
  updatedAt: 0,
} as unknown as Item;

const plan = (over: Partial<PlanContextValue> = {}): PlanContextValue =>
  ({
    items: new Map([[card.id, card]]),
    types: ITEM_TYPES,
    status: 'ready',
    self: null,
    people: [],
    canEdit: true,
    canEditCards: true,
    canVote: true,
    presence: new Map(),
    statusNames: new Map(),
    openItemId: null,
    itemsScope: { ownerId: 'user_a', projectId: 'p1', shareCode: null },
    retry: vi.fn(),
    openItem: vi.fn(),
    openNewItem: vi.fn(),
    addItem: vi.fn(),
    moveItem: vi.fn(),
    updateBoard: vi.fn(),
    createTypeForBoard: vi.fn(),
    announce: vi.fn(),
    ...over,
  }) as unknown as PlanContextValue;

const board: ShapeElement = {
  id: 'b1',
  type: 'shape',
  shape: 'plan-board',
  x: 0,
  y: 0,
  width: 1200,
  height: 600,
  planBoard: { ...presetSetup('kanban'), title: 'Sprint', widgets: [] },
} as unknown as ShapeElement;

const draw = (value: PlanContextValue) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({})),
  );
  render(
    <SelectionStoreProvider store={createSelectionStore()}>
      <PlanProvider value={value}>
        <PlanBoardView element={board} />
      </PlanProvider>
    </SelectionStoreProvider>,
  );
};

const cellOf = (status: string) =>
  document.querySelector<HTMLElement>(`[data-plan-status="${status}"]:not([data-plan-strip])`)!;
const cameraIn = (status: string) =>
  cellOf(status).querySelector<HTMLElement>('[data-card-photo-trigger]');
const files = (...list: File[]) => ({
  files: list,
  items: list.map((f) => ({ kind: 'file', type: f.type })),
  types: ['Files'],
  dropEffect: 'none',
});
const photo = new File([new Uint8Array(4)], 'chair.jpg', { type: 'image/jpeg' });

describe('the camera button', () => {
  it('sits in each cell’s Add Card row for an Editor and a Participant, and opens the dialog there', async () => {
    draw(plan());
    expect(cameraIn('todo')?.getAttribute('aria-label')).toBe('Add from Photo');
    expect(cameraIn('done')).toBeTruthy();
    fireEvent.click(cameraIn('done')!);
    expect((await screen.findByText('no file')).getAttribute('data-photo-host')).toBe('done');
    cleanup();
    draw(plan({ canEdit: false }));
    expect(cameraIn('todo')).toBeTruthy();
  });

  it('is never offered to a Viewer, or outside the editor', () => {
    draw(plan({ canEditCards: false }));
    expect(cameraIn('todo')).toBeNull();
    cleanup();
    env.editor = false;
    draw(plan());
    expect(cameraIn('todo')).toBeNull();
  });

  it('stays with No AI on, saying the card is filled in by hand', () => {
    env.aiOn = false;
    draw(plan());
    expect(cameraIn('todo')).toBeTruthy();
    expect(document.body.textContent).toContain('Take or pick a photo and fill in the card.');
  });

  it('is dimmed on an Offline plan and while offline, and opens nothing', () => {
    env.offlinePlan = true;
    draw(plan());
    expect(cameraIn('todo')?.getAttribute('aria-disabled')).toBe('true');
    expect(document.body.textContent).toContain(
      'Save this plan to your account to add from a photo.',
    );
    fireEvent.click(cameraIn('todo')!);
    expect(document.querySelector('[data-photo-host]')).toBeNull();
    cleanup();
    env.offlinePlan = false;
    env.online = false;
    draw(plan());
    expect(document.body.textContent).toContain(
      'You’re offline. Add from Photo needs a connection.',
    );
  });
});

describe('a drop on a cell', () => {
  it('rings while an image is over its empty space, and opens the dialog with it', async () => {
    draw(plan());
    const cell = cellOf('doing');
    fireEvent.dragOver(cell, { dataTransfer: files(photo) });
    expect(cell.hasAttribute('data-cell-photo-over')).toBe(true);
    expect(cell.textContent).toContain('Drop to Add from Photo');
    fireEvent.drop(cell, { dataTransfer: files(photo) });
    expect((await screen.findByText('chair.jpg')).getAttribute('data-photo-host')).toBe('doing');
  });

  it('does nothing for a file that isn’t an image, or a drop on a card', () => {
    draw(plan());
    const cell = cellOf('todo');
    const text = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.dragOver(cell, { dataTransfer: files(text) });
    expect(cell.hasAttribute('data-cell-photo-over')).toBe(false);
    fireEvent.drop(cell, { dataTransfer: files(text) });
    const onCard = cell.querySelector('[data-plan-card]')!;
    fireEvent.drop(onCard, { dataTransfer: files(photo) });
    expect(document.querySelector('[data-photo-host]')).toBeNull();
  });
});
