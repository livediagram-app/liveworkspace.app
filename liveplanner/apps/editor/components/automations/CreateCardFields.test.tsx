// @vitest-environment jsdom
// docs/specs/026-plan/automations.md "Create Card's Description and fields" (Work Tracker 1583): Create Card's panel
// takes a Description and Set Fields, each with Insert a Value; Add Field offers the type's Text, Long Text, Choice,
// Link, Email and Image fields not yet set; Remove takes one away; a new type keeps only the fields it holds.
import './test-kit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import type { AutomationAction, AutomationRuleBody, ItemTypeDef } from '@liveplanner/items';
import { RuleContextProvider } from '@liveworkspace/automations-ui/rule-context';
import { CreateCardPanel, settableFields } from './step-panels/CreateCardPanel';
import { newRuleBody } from './rule-draft';
import { outline } from './test-fixtures';

afterEach(cleanup);

const FEEDBACK: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'New feedback',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'description', 'f-feeling', 'f-page', 'f-shot', 'f-mail', 'f-score'],
  custom: [
    { id: 'f-feeling', label: 'Feeling', kind: 'choice', options: ['Okay', 'Love It'] },
    { id: 'f-page', label: 'Page', kind: 'link' },
    { id: 'f-shot', label: 'Screenshot', kind: 'image' },
    { id: 'f-mail', label: 'Email Address', kind: 'email' },
    { id: 'f-score', label: 'Score', kind: 'number' },
  ],
};
const NOTE: ItemTypeDef = {
  id: 'note',
  label: 'Note',
  newTitle: 'New note',
  glyph: 'item',
  color: '#64748b',
  fields: ['title', 'f-page'],
  custom: [{ id: 'f-page', label: 'Page', kind: 'link' }],
};
const BARE: ItemTypeDef = { ...NOTE, id: 'bare', label: 'Bare', fields: ['title'], custom: [] };
const PLAN = outline({ types: [FEEDBACK, NOTE, BARE] });

type CreateCard = AutomationAction & { kind: 'create_card' };
let latest: CreateCard;
const rule: AutomationRuleBody = {
  ...newRuleBody('Feedback', 'UTC'),
  trigger: { kind: 'incoming_webhook' },
};

function Panel({ start, incoming = true }: { start: CreateCard; incoming?: boolean }) {
  const [a, setA] = useState(start);
  return (
    <RuleContextProvider value={{ incoming, ruleId: 'r1', hook: undefined, now: 0, body: rule }}>
      <CreateCardPanel
        action={a}
        outline={PLAN}
        invalid={false}
        onChange={(next) => {
          latest = next as CreateCard;
          setA(next as CreateCard);
        }}
      />
    </RuleContextProvider>
  );
}
const options = (name: string) =>
  [...screen.getByLabelText<HTMLSelectElement>(name).options].map((o) => o.textContent);
const START: CreateCard = { kind: 'create_card', type: 'feedback', title: '{{webhook.title}}' };

describe('Create Card’s Description and Set Fields', () => {
  it('offers only the type’s fields a rule sets', () => {
    expect(settableFields(FEEDBACK).map((f) => f.id)).toEqual([
      'f-feeling',
      'f-page',
      'f-shot',
      'f-mail',
    ]);
    expect(settableFields(undefined)).toEqual([]);
  });

  it('adds a field, fills it, and removes it', async () => {
    render(<Panel start={START} />);
    expect(options('Add Field')).toEqual([
      'Add Field…',
      'Feeling',
      'Page',
      'Screenshot',
      'Email Address',
    ]);
    fireEvent.change(screen.getByLabelText('Add Field'), { target: { value: 'f-feeling' } });
    expect(latest).toEqual({ ...START, fields: [{ field: 'f-feeling', text: '' }] });
    const feeling = await screen.findByRole('textbox', { name: 'Feeling' });
    fireEvent.change(feeling, { target: { value: 'Okay' } });
    expect(latest.fields).toEqual([{ field: 'f-feeling', text: 'Okay' }]);
    // A field set once is offered no more.
    expect(options('Add Field')).not.toContain('Feeling');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Feeling' }));
    expect(latest).toEqual(START);
    expect(screen.queryByRole('textbox', { name: 'Feeling' })).toBeNull();
  });

  it('inserts a webhook value into a field with Insert a Value', async () => {
    render(<Panel start={{ ...START, fields: [{ field: 'f-page', text: '' }] }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Insert a Value into Page' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Webhook Field…' }));
    const path = await screen.findByRole('textbox', { name: 'Webhook Field' });
    fireEvent.change(path, { target: { value: 'page' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }));
    expect(latest.fields).toEqual([{ field: 'f-page', text: '{{webhook.page}}' }]);
  });

  it('takes a Description with values, dropping it when emptied', async () => {
    render(<Panel start={START} />);
    const description = await screen.findByRole('textbox', { name: 'Description' });
    fireEvent.change(description, { target: { value: '{{webhook.description}}' } });
    expect(latest).toEqual({ ...START, description: '{{webhook.description}}' });
    expect(
      await screen.findByRole('button', { name: 'Insert a Value into Description' }),
    ).toBeTruthy();
    fireEvent.change(description, { target: { value: '' } });
    expect(latest).toEqual(START);
  });

  it('keeps only the fields a new type holds, and shows none for a type with none', async () => {
    render(
      <Panel
        start={{
          ...START,
          fields: [
            { field: 'f-feeling', text: 'x' },
            { field: 'f-page', text: 'y' },
          ],
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText('Card Type'), { target: { value: 'note' } });
    expect(latest).toEqual({ ...START, type: 'note', fields: [{ field: 'f-page', text: 'y' }] });
    expect(await screen.findByRole('group', { name: 'Set Fields' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Card Type'), { target: { value: 'bare' } });
    expect(latest).toEqual({ ...START, type: 'bare' });
    expect(screen.queryByRole('group', { name: 'Set Fields' })).toBeNull();
  });

  it('gives Remove a 44px target on a phone', async () => {
    render(<Panel start={{ ...START, fields: [{ field: 'f-mail', text: '' }] }} />);
    const remove = await screen.findByRole('button', { name: 'Remove Email Address' });
    expect(remove.className).toContain('size-11');
    expect(remove.className).toContain('sm:size-9');
  });

  it('offers no card to copy from or share a column with in an Incoming Webhook rule', () => {
    render(<Panel start={START} />);
    expect(options('Column')[0]).toBe("The Card Type's Default Column");
    expect(options('Column')).not.toContain('The Same Column');
    expect(screen.queryByText('Copy From This Card')).toBeNull();
    cleanup();
    // A card trigger keeps both.
    render(<Panel start={START} incoming={false} />);
    expect(options('Column')[0]).toBe('The Same Column');
    expect(screen.getByText('Copy From This Card')).toBeTruthy();
  });
});
