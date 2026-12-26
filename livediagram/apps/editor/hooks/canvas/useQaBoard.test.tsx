// @vitest-environment jsdom

// Posting to a full Q&A board (docs/specs/012-collaboration/qa-board.md): the
// add is refused here and says so, so the composer keeps the draft.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QA_MAX_NOTES, type QaNote, type ShapeElement, type Tab } from '@livediagram/document';
import { apiQaAction } from '@/lib/api-client';
import { QA_BOARD_FULL_MESSAGE, useQaBoard } from './useQaBoard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ apiQaAction: vi.fn() }));

const board = (n: number): ShapeElement => ({
  id: 'qa',
  type: 'shape',
  shape: 'qa-board',
  x: 0,
  y: 0,
  width: 300,
  height: 300,
  qaNotes: Array.from(
    { length: n },
    (_, i) => ({ id: `n${i}`, text: 'q', voters: [] }) as unknown as QaNote,
  ),
});

const stored = (): Tab[] => [{ id: 't', name: 'Tab', elements: [board(0)] }];

const hook = (
  documentId: string | null,
  onError = vi.fn(),
  commitTabs = vi.fn(),
  lastSavedTabsRef: { current: Tab[] } = { current: stored() },
) =>
  renderHook(() =>
    useQaBoard({
      documentId,
      activeId: 't',
      selfParticipant: { id: 'me', name: 'Me', color: '#000', status: 'online' },
      sessionShareCode: null,
      applyRemoteTabs: vi.fn(),
      commitTabs,
      lastSavedTabsRef,
      onError,
    }),
  );

describe('useQaBoard addQaNote', () => {
  // The board filled up between this viewer's look and the post: the server answers with the board, the
  // note left out, and the person is told while the composer puts the draft back.
  it('reports a post the server refused at the cap', async () => {
    const full = board(QA_MAX_NOTES).qaNotes!;
    vi.mocked(apiQaAction).mockResolvedValueOnce({ notes: full, rev: 9, voterId: 'v' });
    const onError = vi.fn();
    const { result } = hook('d1', onError);
    const sent = result.current.addQaNote(board(QA_MAX_NOTES - 1), 'Why?', false);
    expect(sent).toBeInstanceOf(Promise);
    expect(await sent).toBe(false);
    expect(onError).toHaveBeenCalledWith(QA_BOARD_FULL_MESSAGE);
  });

  it('answers false when the request fails, so the composer keeps the words', async () => {
    vi.mocked(apiQaAction).mockRejectedValueOnce(new Error('offline'));
    const onError = vi.fn();
    const { result } = hook('d1', onError);
    expect(await result.current.addQaNote(board(0), 'Why?', false)).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('waits for a board just added to be saved, then posts', async () => {
    vi.useFakeTimers();
    vi.mocked(apiQaAction).mockClear();
    vi.mocked(apiQaAction).mockImplementationOnce(async (_o, _d, _t, _e, action) => ({
      notes: [{ id: (action as { id: string }).id, text: 'Why?', at: 1, voters: [] }],
      rev: 0,
      voterId: 'v',
    }));
    const onError = vi.fn();
    const saved: { current: Tab[] } = { current: [{ id: 't', name: 'Tab', elements: [] }] };
    const { result } = hook('d1', onError, vi.fn(), saved);
    const sent = result.current.addQaNote(board(0), 'Why?', false);
    await vi.advanceTimersByTimeAsync(600);
    expect(apiQaAction).not.toHaveBeenCalled();
    saved.current = stored();
    await vi.advanceTimersByTimeAsync(200);
    vi.useRealTimers();
    expect(await sent).toBe(true);
    // The first save may have carried the note: the server's answer at the same rev is still its word.
    const shown = saved.current[0]!.elements[0] as ShapeElement;
    expect(shown.qaNotes).toHaveLength(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('asks again when a new board of somebody else’s is not saved yet', async () => {
    vi.useFakeTimers();
    vi.mocked(apiQaAction).mockClear();
    vi.mocked(apiQaAction)
      .mockRejectedValueOnce(Object.assign(new Error('missing'), { status: 404 }))
      .mockImplementationOnce(async (_o, _d, _t, _e, action) => ({
        notes: [{ id: (action as { id: string }).id, text: 'Why?', at: 1, voters: [] }],
        rev: 1,
        voterId: 'v',
      }));
    const onError = vi.fn();
    const { result } = hook('d1', onError);
    const sent = result.current.addQaNote(board(0), 'Why?', false);
    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    expect(await sent).toBe(true);
    expect(apiQaAction).toHaveBeenCalledTimes(2);
    expect(onError).not.toHaveBeenCalled();
  });

  it('confirms a post the server took', async () => {
    vi.mocked(apiQaAction).mockImplementationOnce(async (_o, _d, _t, _e, action) => ({
      notes: [{ id: (action as { id: string }).id, text: 'Why?', at: 1, voters: [] }],
      rev: 1,
      voterId: 'v',
    }));
    const onError = vi.fn();
    const { result } = hook('d1', onError);
    expect(await result.current.addQaNote(board(0), 'Why?', false)).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });

  it('refuses a note on a full board, without sending it', async () => {
    const commitTabs = vi.fn();
    const { result } = hook(null, vi.fn(), commitTabs);
    expect(result.current.addQaNote(board(QA_MAX_NOTES), 'Why?', false)).toBe(false);
    expect(commitTabs).not.toHaveBeenCalled();
    expect(await result.current.addQaNote(board(0), 'Why?', false)).toBe(true);
  });
});
