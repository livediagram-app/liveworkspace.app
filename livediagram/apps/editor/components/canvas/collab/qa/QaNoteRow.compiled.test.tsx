// @vitest-environment jsdom
// A question's row on a Q&A board (docs/specs/012-collaboration/qa-board.md) as the editor's build runs it, through the React
// Compiler: how long ago it was asked keeps up with the clock.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { QaNote } from '@livediagram/document';

const { QaNoteRow } = await vi.importActual<typeof import('./QaNoteRow')>('./QaNoteRow?compiled');

beforeEach(() => vi.useFakeTimers({ now: 1_000_000_000 }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('says how long ago as the minutes pass', () => {
  const note = { id: 'n', text: 'Why?', at: Date.now(), voters: [] } as unknown as QaNote;
  render(
    <ul>
      <QaNoteRow note={note} rank={0} maxVotes={0} mine={false} fresh={false} textColor="#000" />
    </ul>,
  );
  const said = () => screen.getByRole('listitem').textContent;
  const before = said();
  act(() => void vi.advanceTimersByTime(5 * 60_000));
  expect(said()).not.toBe(before);
});
