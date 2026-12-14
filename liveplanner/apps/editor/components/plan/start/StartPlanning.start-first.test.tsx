// @vitest-environment jsdom

// Start Planning before anything is made (docs/specs/007-editor/new-project-route.md "Start first", Work Tracker 1617):
// the Board tile on Explorer Home opens Start Planning on Boards, and nothing is made until a pick. The pick is handed
// to the new plan's own Start Planning, which makes it there, once.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCommunityEnabledForTests } from '@liveworkspace/community-ui';
import { resetCommunityStartForTests } from '@liveworkspace/community-ui/start';
import { StartFirst, handStartChoice } from '@liveworkspace/workbench/components/start/start-first';
import { StartPlanning } from './StartPlanning';
import { startItems } from './start-planning-items';

vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/components/connect/useConnectStart', () => ({ useConnectStart: () => undefined }));

beforeEach(() => {
  resetCommunityStartForTests();
  resetCommunityEnabledForTests();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ categories: {}, communityEnabled: false })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const board = startItems({ hasCards: false, suggestions: [] }).find((i) => i.kind === 'board')!;
const rail = () => screen.getByRole('navigation', { name: 'Categories' });
const chosen = () => rail().querySelector('[aria-current="true"]')?.getAttribute('data-rail');

describe('Start Planning, before anything is made', () => {
  it('opens on Boards and hands the pick on, making nothing', async () => {
    const onPickBoard = vi.fn();
    const onFirst = vi.fn();
    render(
      <StartFirst category="boards" onChoose={onFirst}>
        <StartPlanning onPickBoard={onPickBoard} />
      </StartFirst>,
    );
    expect(chosen()).toBe('boards');
    const cards = screen.getByRole('region', { name: 'Boards' });
    fireEvent.click(await within(cards).findByRole('button', { name: new RegExp(board.name) }));
    expect(onFirst).toHaveBeenCalledWith({ category: 'boards', card: board.id });
    expect(onPickBoard).not.toHaveBeenCalled();
  });

  it('makes the handed pick on the new plan’s Start Planning, once', () => {
    const onPickBoard = vi.fn();
    handStartChoice({ category: 'boards', card: board.id });
    render(<StartPlanning onPickBoard={onPickBoard} />);
    expect(onPickBoard).toHaveBeenCalledTimes(1);
    expect(onPickBoard).toHaveBeenCalledWith(board.kind === 'board' ? board.preset : null);
  });
});
