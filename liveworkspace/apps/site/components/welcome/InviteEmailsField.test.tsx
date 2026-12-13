// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);
import { InviteEmailsField, takeEmails, takeProblem } from './InviteEmailsField';

describe('takeEmails', () => {
  it('adds good addresses once, in lower case, and keeps the rest to fix', () => {
    const taken = takeEmails('Maya@x.io, nope maya@x.io jo@x.io', ['jo@x.io']);
    expect(taken.emails).toEqual(['jo@x.io', 'maya@x.io']);
    expect(taken.rest).toBe('nope');
    expect(takeProblem(taken)).toMatch(/“nope” doesn’t look like an email address/);
  });

  it('stops at the most', () => {
    const taken = takeEmails('a@x.io b@x.io', ['c@x.io'], 2);
    expect(taken.emails).toEqual(['c@x.io', 'a@x.io']);
    expect(taken.full).toBe(true);
    expect(taken.rest).toBe('b@x.io');
  });
});

function Host() {
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <InviteEmailsField
      emails={emails}
      onEmails={setEmails}
      draft={draft}
      onDraft={setDraft}
      problem={problem}
      onProblem={setProblem}
    />
  );
}

describe('InviteEmailsField', () => {
  it('takes an address out of the field on Enter, lists it behind the badge, and removes it', () => {
    render(<Host />);
    const field = screen.getByLabelText<HTMLInputElement>('Invite by Email');
    fireEvent.change(field, { target: { value: 'maya@x.io' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(field.value).toBe('');
    const list = screen.getByRole('button', { name: /1 to invite/ });
    expect(list.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(list);
    expect(list.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Remove maya@x.io' }));
    expect(screen.queryByRole('button', { name: /to invite/ })).toBeNull();
  });

  it('keeps an address that does not look right in the field and says why', () => {
    render(<Host />);
    const field = screen.getByLabelText<HTMLInputElement>('Invite by Email');
    fireEvent.change(field, { target: { value: 'maya' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(field.value).toBe('maya');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/doesn’t look like an email address/)).toBeTruthy();
  });
});
