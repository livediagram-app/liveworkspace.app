// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createWorkspacePlaceMessages } from './useWorkspacePlaceMessages';

type Place = { type: 'app:place'; v: 1; view: string; folderId: string | null; itemCount: number };
const useWorkspacePlaceMessages = createWorkspacePlaceMessages<Place>('app:place');

// `app:place` (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "Workspace messages", WB63): sent
// whenever a field of the place changes, never twice with the same fields.
describe('useWorkspacePlaceMessages', () => {
  it('sends a place once per change of its fields', () => {
    const port = { send: vi.fn<(message: Place) => void>() };
    const { result } = renderHook(() => useWorkspacePlaceMessages(port));
    const folder = (itemCount: number) => ({ view: 'folder', folderId: 'f1', itemCount });

    result.current(folder(0));
    result.current(folder(0));
    result.current(folder(1));

    expect(port.send.mock.calls.map((c) => c[0])).toEqual([
      { type: 'app:place', v: 1, ...folder(0) },
      { type: 'app:place', v: 1, ...folder(1) },
    ]);
  });
});
