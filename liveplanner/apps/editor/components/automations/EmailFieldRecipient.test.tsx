// @vitest-environment jsdom
// docs/specs/026-plan/automations.md "An Email field of the card" (Work Tracker 1914): Send Email's To offers each
// Email field of the plan's card types, as "The Card’s <Field>"; a plan with none offers none; picking one saves
// `{ field }`, and its hint says where the email goes and what it counts toward.
import './test-kit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import type { AutomationAction, AutomationRuleBody, ItemTypeDef } from '@liveplanner/items';
import { RuleContextProvider } from '@liveworkspace/automations-ui/rule-context';
import { TextActionPanel } from './step-panels/TextActionPanel';
import { newRuleBody } from './rule-draft';
import { outline } from './test-fixtures';

afterEach(cleanup);

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'f-mail', 'f-note'],
  custom: [
    { id: 'f-mail', label: 'Email Address', kind: 'email' },
    { id: 'f-note', label: 'Note', kind: 'text' },
  ],
};
const NOTE: ItemTypeDef = {
  id: 'note',
  label: 'Note',
  newTitle: 'New note',
  glyph: 'item',
  color: '#64748b',
  fields: ['title'],
  custom: [],
};

type Email = AutomationAction & { kind: 'email' };
let latest: Email;
const rule: AutomationRuleBody = newRuleBody('Respond', 'UTC');

function Panel({ start, types }: { start: Email; types: ItemTypeDef[] }) {
  const [a, setA] = useState(start);
  return (
    <RuleContextProvider
      value={{ incoming: false, ruleId: 'r1', hook: undefined, now: 0, body: rule }}
    >
      <TextActionPanel
        action={a}
        outline={outline({ types })}
        invalidPath={null}
        onChange={(next) => {
          latest = next as Email;
          setA(next as Email);
        }}
      />
    </RuleContextProvider>
  );
}

const start: Email = { kind: 'email', to: { assignee: true }, subject: 's', body: 'b' };
const to = () => screen.getByLabelText<HTMLSelectElement>('To');

describe('Send Email to an Email field of the card', () => {
  it('offers each Email field of the plan’s types, and saves the field picked', async () => {
    render(<Panel start={start} types={[FEEDBACK, NOTE]} />);
    const options = [...to().options].map((o) => o.textContent);
    expect(options).toContain('The Card’s Email Address');
    expect(options).not.toContain('The Card’s Note');
    fireEvent.change(to(), { target: { value: 'field:f-mail' } });
    expect(latest.to).toEqual({ field: 'f-mail' });
    expect(
      await screen.findByText(/to the address the card holds, with an Unsubscribe link/),
    ).toBeTruthy();
    expect(to().value).toBe('field:f-mail');
  });

  it('offers none in a plan with no Email field', () => {
    render(<Panel start={start} types={[NOTE]} />);
    expect([...to().options].map((o) => o.textContent)).toEqual([
      'The Card’s Assignee',
      'The Person Who Triggered It',
      'Email Addresses',
      'Ana Costa',
      'Marco Ruiz',
    ]);
  });

  it('reads a field gone from the plan as no longer here', () => {
    render(<Panel start={{ ...start, to: { field: 'f-gone' } }} types={[FEEDBACK]} />);
    expect(to().selectedOptions[0]!.textContent).toBe('A Field No Longer Here');
  });
});
