// @vitest-environment jsdom
// Settings › Calls › Room Behind a New Meeting (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new
// Meeting"): every room with its picture, the chosen one marked, Blank Space among them.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CALL_ROOMS, CALL_SPACE_MEETING } from '@liveworkspace/index-client';
import { CallRoomPanel } from './CallRoomPanel';
import { CallSpacePanel } from './CallSpacePanel';

afterEach(cleanup);
const group = () => screen.getByRole('radiogroup', { name: 'Room Behind a New Meeting' });

describe('CallRoomPanel', () => {
  it('offers every room with a picture of it, Blank Space included, the default first', () => {
    render(<CallRoomPanel value="team-pod" onChange={() => {}} />);
    const radios = within(group()).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual(CALL_ROOMS.map((r) => r.name));
    expect(radios.map((r) => (r as HTMLInputElement).checked)).toEqual(
      CALL_ROOMS.map((r) => r.kind === 'team-pod'),
    );
    for (const { kind } of CALL_ROOMS)
      expect(
        document.querySelector(`[data-call-room="${kind}"] .preview-art-tile svg`),
      ).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Blank Space' })).toBeTruthy();
  });

  it('writes the room pressed', () => {
    const onChange = vi.fn();
    render(<CallRoomPanel value="team-pod" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Document Room' }));
    expect(onChange).toHaveBeenCalledWith('document-room');
  });

  it('describes each: what it is, which is the default and which has a Screen', () => {
    render(<CallRoomPanel value="cafe" onChange={() => {}} />);
    const says = (name: string) =>
      document.getElementById(
        screen.getByRole('radio', { name }).getAttribute('aria-describedby')!,
      )!.textContent;
    expect(says('Team Pod')).toMatch(/^Default\. /);
    expect(says('Cafe')).not.toMatch(/Default|Screen/);
    expect(says('Document Room')).toMatch(/Has a Screen\.$/);
  });

  it('is named beside A New Meeting, with the way to it, and beside no other place', async () => {
    const spaces = { list: async () => [], token: async () => null };
    const both = (value: string | null) => (
      <>
        <CallSpacePanel spaces={spaces} value={value} onChange={() => {}} room="cafe" />
        <CallRoomPanel value="cafe" onChange={() => {}} />
      </>
    );
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { rerender } = render(both(CALL_SPACE_MEETING));
    const way = await screen.findByRole('button', { name: 'Choose Another Room' });
    expect(way.closest('p')!.textContent).toMatch(/^Go to Space there opens the Cafe\./);
    fireEvent.click(way);
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Cafe' }));
    expect(scroll).toHaveBeenCalled();
    rerender(both(null));
    expect(screen.queryByRole('button', { name: 'Choose Another Room' })).toBeNull();
  });

  it('is a choice apart from Calls Open In: its radios share no name with it', () => {
    render(<CallRoomPanel value="team-pod" onChange={() => {}} />);
    const names = new Set(
      within(group())
        .getAllByRole('radio')
        .map((r) => r.getAttribute('name')),
    );
    expect([...names]).toEqual(['call-room']);
  });
});
