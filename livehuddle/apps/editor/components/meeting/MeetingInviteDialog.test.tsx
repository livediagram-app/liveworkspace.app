// @vitest-environment jsdom
// Invite to a Meeting (docs/specs/012-collaboration/meetings.md "Switching"): only someone still there to ask is sent an
// invite, though they were picked before they joined another meeting or left.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { MeetingPerson } from '@/lib/meeting/meeting-roster';
import { DEFAULT_AVATAR_CONFIG } from '@livehuddle/avatar/config';
import { MeetingInviteDialog } from './MeetingInviteDialog';

afterEach(cleanup);

const person = (id: string, name: string) =>
  ({ id, name, config: DEFAULT_AVATAR_CONFIG }) as unknown as MeetingPerson;

it('sends to the picked who are still there, and to nobody once they have all gone', () => {
  const onSend = vi.fn();
  const dialog = (people: MeetingPerson[]) => (
    <MeetingInviteDialog people={people} onSend={onSend} onClose={vi.fn()} />
  );
  const both = [person('a', 'Ada'), person('b', 'Bo')];
  const { rerender } = render(dialog(both));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ada' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Bo' }));
  rerender(dialog([both[1]!]));
  fireEvent.click(screen.getByRole('button', { name: 'Send Invites' }));
  expect(onSend).toHaveBeenCalledWith(['b']);
  rerender(dialog([]));
  expect(screen.getByRole('button', { name: 'Send Invites' }).hasAttribute('disabled')).toBe(true);
});
