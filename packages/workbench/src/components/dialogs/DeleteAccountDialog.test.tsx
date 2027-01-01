// @vitest-environment jsdom
import { forgetSpaces, saySpaces } from '@liveworkspace/ui/own-space';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AccountDeletion, DeletionCodeSent } from '../../lib/account-deletion';

// Each product's docs/specs/014-identity/auth-and-guest-access.md "Deleting an account": the typed email, then the code
// emailed to the account; the server checks the code before anything is deleted, so a wrong one deletes nothing.

const calls: string[] = [];
const session = vi.hoisted(() => ({ fail: false, published: true }));
vi.mock('../providers/deferred-auth', () => ({
  useDeferredAuth: () => ({
    user: { email: 'Ada@Example.com' },
    deleteAccount: session.published
      ? async () => {
          calls.push('session');
          if (session.fail) throw new Error('offline');
        }
      : null,
  }),
}));

import { confirmEmailState, DeleteAccountDialog } from './DeleteAccountDialog';

afterEach(() => {
  calls.length = 0;
  session.fail = false;
  session.published = true;
});

function open(
  opts: {
    sent?: DeletionCodeSent[];
    results?: (AccountDeletion | Error)[];
    // liveworkspace.app's own Settings: no app, nothing Offline.
    platform?: boolean;
  } = {},
) {
  const sent = [...(opts.sent ?? ['sent'])];
  const results = [...(opts.results ?? ['deleted'])];
  const props = {
    onClose: vi.fn(),
    onDeleted: vi.fn(),
    onDataDeleted: vi.fn(() => void calls.push('tracked')),
    sendCode: vi.fn(async () => {
      calls.push('send');
      return sent.shift() ?? 'sent';
    }),
    deleteAccount: vi.fn(async (code: string) => {
      calls.push(`delete ${code}`);
      const next = results.shift() ?? 'deleted';
      if (next instanceof Error) throw next;
      return next;
    }),
  };
  const view = render(
    opts.platform ? (
      <DeleteAccountDialog open {...props} />
    ) : (
      <DeleteAccountDialog open appName="livediagram" localItems="Canvases" {...props} />
    ),
  );
  return { ...props, view };
}

const emailBox = () => screen.getByRole('textbox', { name: /to confirm/ });
const digitBoxes = () => screen.getAllByRole('textbox', { name: /^Digit/ });
const sendCodeButton = () => screen.getByRole('button', { name: 'Send Code' });
const deleteButton = () => screen.getByRole('button', { name: 'Delete Account' });

async function toCodeStep() {
  fireEvent.change(emailBox(), { target: { value: ' ada@example.com ' } });
  fireEvent.click(sendCodeButton());
  await screen.findByRole('group', { name: 'Deletion code' });
}

function typeCode(code: string) {
  fireEvent.paste(digitBoxes()[0]!, { clipboardData: { getData: () => code } });
}

describe('DeleteAccountDialog', () => {
  it('says what goes, in every app, before anything else', () => {
    open();
    expect(
      screen.getByText(/everything that is only yours in every liveworkspace app/),
    ).toBeTruthy();
    expect(screen.getByText(/not just livediagram/)).toBeTruthy();
    expect(screen.getByText(/Canvases kept Offline stay on this device/)).toBeTruthy();
    // Every app's work goes, so every app is named: the five that share the account today.
    expect(
      screen.getByText(
        /every canvas, plan, document, design, space, knowledgebase, site and person in livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livepeople/,
      ),
    ).toBeTruthy();
  });

  // accounts.md "Closing an account": until accounts' list is read, or on a page that never reads it, nothing is said
  // to go that a shared space would keep.
  it('says only what is true while who is in the spaces is not known', () => {
    const { view } = open();
    const text = view.baseElement.textContent ?? '';
    expect(text).toContain(
      'including the Trash, apart from what is in a space other people are in',
    );
    expect(text).toContain(
      'any paid plan for those teams, or for a space nobody else is in, which',
    );
    expect(text).toContain('If your card pays for a space, a team or an organisation other people');
    expect(text).toContain(
      'any older file in your own space that other people may have made, where nothing says who did',
    );
    expect(text).not.toContain('My Work');
  });

  // own-space.md "Closing an account", and subscription.md "Whose card pays": the space, its files and its plan stay.
  it('says their own space stays with the others in it, and that their card stops for it', () => {
    const own = { id: 'my_ada', name: 'Ada’s Space', role: 'admin' as const, converted: true };
    const none: ReadonlySet<string> = new Set();
    const said = (converted: boolean, members: number) => {
      saySpaces({ own: { ...own, converted }, members, alone: none, myWorksOf: none });
      const { view } = open();
      const text = view.baseElement.textContent ?? '';
      view.unmount();
      return text;
    };
    try {
      const shared = said(true, 2);
      expect(shared).toContain('What is in Ada’s Space stays with the other people in it');
      expect(shared).toContain('any paid plan for those teams, which ends straight away');
      expect(shared).toContain('If your card pays for Ada’s Space, a team or an organisation');
      // Still a My Work, it is made a space first, and stays the same (ending-a-space.md "Closing an account").
      expect(said(false, 2)).toBe(shared);
      // Alone in it, it goes with the account.
      const gone = said(true, 1);
      expect(gone).not.toContain('stays with the other people');
      expect(gone).toContain('that other people may have made, where nothing says who did');
      expect(shared).not.toContain('other people may have made');
      expect(gone).toContain('any paid plan for Ada’s Space or those teams, which ends');
      expect(gone).toContain('If your card pays for a team or an organisation');
      expect(shared).toContain('apart from what is in a space other people are in');
    } finally {
      forgetSpaces();
    }
  });

  it('asks for a code only once the email matches, whatever its case', async () => {
    const { sendCode } = open();
    expect((sendCodeButton() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(emailBox(), { target: { value: 'someone@else.com' } });
    fireEvent.submit(sendCodeButton().closest('form')!);
    expect(sendCode).not.toHaveBeenCalled();
    await toCodeStep();
    expect(sendCode).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/We emailed a 6-digit code to/)).toBeTruthy();
    expect(screen.getByText('Ada@Example.com')).toBeTruthy();
  });

  it('keeps the email box neutral while empty or mid-typing, flags a mismatch, and never reads a match as an error', () => {
    open();
    const box = emailBox();
    const hint = () => screen.queryByText('That isn’t your account’s email.');
    // Empty: no danger tone, no hint.
    expect(box.getAttribute('data-state')).toBe('empty');
    expect(box.getAttribute('aria-invalid')).toBeNull();
    expect(box.className).not.toMatch(/rose/);
    expect(hint()).toBeNull();
    // A correct start of the address is not wrong yet.
    fireEvent.change(box, { target: { value: 'ada@ex' } });
    expect(box.getAttribute('data-state')).toBe('typing');
    expect(box.className).not.toMatch(/rose/);
    expect(hint()).toBeNull();
    // Once it can no longer become the address, it says so.
    fireEvent.change(box, { target: { value: 'ada@exz' } });
    expect(box.getAttribute('data-state')).toBe('mismatch');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(box.getAttribute('aria-describedby')).toBe('delete-confirm-email-hint');
    expect(box.className).toMatch(/border-rose-400/);
    expect(hint()).toBeTruthy();
    // The match, in any case and with stray spaces: green, no red anywhere on the box.
    fireEvent.change(box, { target: { value: ' ADA@example.com ' } });
    expect(box.getAttribute('data-state')).toBe('match');
    expect(box.getAttribute('aria-invalid')).toBeNull();
    expect(box.className).not.toMatch(/rose/);
    expect(box.className).toMatch(/border-emerald-500/);
    expect(hint()).toBeNull();
  });

  it.each([
    ['', 'ada@example.com', 'empty'],
    ['   ', 'ada@example.com', 'empty'],
    ['ADA', 'ada@example.com', 'typing'],
    ['bob', 'ada@example.com', 'mismatch'],
    ['ada@example.com.au', 'ada@example.com', 'mismatch'],
    ['Ada@Example.com', 'ada@example.com', 'match'],
    ['ada', '', 'mismatch'],
  ] as const)('reads %j against %j as %s', (typed, expected, state) => {
    expect(confirmEmailState(typed, expected)).toBe(state);
  });

  it('stays on the email step and says why when no code could be sent', async () => {
    open({ sent: ['rate_limited', 'failed'] });
    fireEvent.change(emailBox(), { target: { value: 'ada@example.com' } });
    fireEvent.click(sendCodeButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(/Wait a minute/);
    fireEvent.click(sendCodeButton());
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/could not send a code/),
    );
    expect(screen.queryByRole('group', { name: 'Deletion code' })).toBeNull();
  });

  it('deletes with the code, then ends the session, then hands over', async () => {
    const { onDeleted, deleteAccount } = open();
    await toCodeStep();
    expect((deleteButton() as HTMLButtonElement).disabled).toBe(true);
    typeCode('123456');
    fireEvent.click(deleteButton());
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(deleteAccount).toHaveBeenCalledWith('123456');
    expect(calls).toEqual(['send', 'delete 123456', 'tracked', 'session']);
  });

  it('deletes nothing on a wrong code, empties the boxes, and lets the person try again', async () => {
    const { onDeleted } = open({ results: ['invalid_code', 'deleted'] });
    await toCodeStep();
    typeCode('000000');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(/wrong or has expired/);
    expect(digitBoxes().map((b) => (b as HTMLInputElement).value)).toEqual([
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
    expect(digitBoxes()[0]!.getAttribute('aria-invalid')).toBe('true');
    expect(calls).toEqual(['send', 'delete 000000']);
    typeCode('123456');
    expect(digitBoxes()[0]!.getAttribute('aria-invalid')).toBeNull();
    fireEvent.click(deleteButton());
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  });

  it.each([
    ['too_many_attempts', /Send a new code/],
    ['rate_limited', /Wait a minute/],
    ['failed', /Could not delete server-side data/],
  ] as const)('says so on %s, keeping the session', async (result, message) => {
    const { onDeleted } = open({ results: [result] });
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(message);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(calls).not.toContain('session');
  });

  it('reads a request that threw as a failure', async () => {
    open({ results: [new Error('offline')] });
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not delete/);
  });

  it('keeps the session and says so when the data went but the account did not close', async () => {
    const { onDeleted } = open({ results: ['account_not_closed'] });
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /livediagram data was deleted, but closing your liveworkspace account failed/,
    );
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('says to sign out when the data went but ending the session failed', async () => {
    session.fail = true;
    const { onDeleted } = open();
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /signing you out failed: offline\. Sign out to finish/,
    );
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('names no app and no Offline items on liveworkspace.app, and says the account went', async () => {
    session.fail = true;
    const { onDeleted } = open({ platform: true });
    const description = document.getElementById('delete-account-description')!.textContent;
    expect(description).toMatch(
      /everything that is only yours in every liveworkspace app. A space/,
    );
    expect(description).not.toMatch(/not just/);
    expect(description).not.toMatch(/Offline/);
    expect(description).toMatch(/This can’t be undone\.$/);
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^Your account was deleted, but signing you out failed: offline\. Sign out to finish/,
    );
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('names no app when closing failed on liveworkspace.app', async () => {
    open({ platform: true, results: ['account_not_closed'] });
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^Your data was deleted, but closing your liveworkspace account failed/,
    );
  });

  it('does nothing until the session can be ended', async () => {
    session.published = false;
    const { deleteAccount } = open();
    await toCodeStep();
    typeCode('123456');
    fireEvent.click(deleteButton());
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('sends a new code on request, and says the old one is gone', async () => {
    const { sendCode } = open({ sent: ['sent', 'sent', 'rate_limited'] });
    await toCodeStep();
    fireEvent.click(screen.getByRole('button', { name: 'Resend Code' }));
    expect((await screen.findByRole('status')).textContent).toMatch(/new code/);
    fireEvent.click(screen.getByRole('button', { name: 'Resend Code' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Wait a minute/);
    expect(sendCode).toHaveBeenCalledTimes(3);
  });

  it('closes on Cancel and Escape, and starts over when opened again', async () => {
    const { onClose, view, ...props } = open();
    await toCodeStep();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    const rerender = (isOpen: boolean) =>
      view.rerender(
        <DeleteAccountDialog
          open={isOpen}
          appName="livediagram"
          localItems="Canvases"
          onClose={onClose}
          {...props}
        />,
      );
    rerender(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(true);
    expect((emailBox() as HTMLInputElement).value).toBe('');
  });

  it('focuses the step’s first field once it opens', async () => {
    vi.useFakeTimers();
    try {
      open();
      act(() => void vi.advanceTimersByTime(50));
      expect(document.activeElement).toBe(emailBox());
    } finally {
      vi.useRealTimers();
    }
  });
});
