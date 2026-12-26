// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import { StepPreview } from './StepPreview';
import { ANA, MARCO, NOW, card, outline } from './test-fixtures';

// docs/specs/026-plan/automations.md "Values": the Preview writes a rule's text as its run would.

afterEach(cleanup);

const TYPES = ITEM_TYPES.map((t) =>
  t.id === 'task'
    ? {
        ...t,
        fields: [...t.fields, 'f-done', 'f-by', 'f-go'],
        custom: [
          { id: 'f-done', label: 'Completed On', kind: 'date' as const },
          { id: 'f-by', label: 'Reviewer', kind: 'person' as const },
          { id: 'f-go', label: 'Approved', kind: 'checkbox' as const },
        ],
      }
    : t,
);
const CARD = card(48, 'Publish pricing page', {
  status: 'done',
  assignee: MARCO,
  due: '2026-09-20',
  priority: 'high',
  'f-done': '2026-11-11',
  'f-by': ANA,
  'f-go': true,
});
const STARTER = card(7, 'Launch');

function filled(
  text: string,
  over: Partial<Parameters<typeof StepPreview>[0]> = {},
  items = [CARD, STARTER],
) {
  const { container } = render(
    <StepPreview
      text={text}
      outline={outline({ types: TYPES, items: new Map(items.map((i: Item) => [i.id, i])) })}
      rule="Wrap Up"
      person="Ana Costa"
      now={NOW}
      timeZone="UTC"
      {...over}
    />,
  );
  return container.querySelector('.whitespace-pre-wrap')?.textContent ?? null;
}

describe('StepPreview', () => {
  it('fills the card’s values as a run writes them', () => {
    expect(
      filled('{{card.title}}, {{card.key}}, {{card.assignee}}, {{card.column}}, {{card.due}}'),
    ).toBe('Publish pricing page, T-48, Marco Ruiz, Done, 20 Sep 2026');
    expect(filled('{{person}}, {{rule}}')).toBe('Ana Costa, Wrap Up');
    // A field by its name on the card's own type: a day as a day, a person by name, a tick as Yes, a priority named.
    expect(
      filled(
        '{{card.field.Completed On}}, {{card.field.reviewer}}, {{card.field.Approved}}, {{card.field.Priority}}',
      ),
    ).toBe('11 Nov 2026, Ana Costa, Yes, High');
  });

  it('reads now and today in the zone the rule is saved in', () => {
    const late = { now: Date.UTC(2026, 8, 30, 23, 30) };
    const text = '{{now}} | {{now.date}} | {{now + 2d}} | {{now - 1d}}';
    expect(filled(text, late)).toBe('30 Sep 2026, 23:30 | 30 Sep 2026 | 2 Oct 2026 | 29 Sep 2026');
    expect(filled(text, { ...late, timeZone: 'Asia/Tokyo' })).toBe(
      '1 Oct 2026, 08:30 | 1 Oct 2026 | 3 Oct 2026 | 30 Sep 2026',
    );
  });

  it('names the card that started the rule only inside a branch', () => {
    expect(filled('{{trigger.key}} {{trigger.title}}', { branch: true })).toBe('T-7 Launch');
    expect(filled('[{{trigger.title}}][{{nope}}]')).toBe('[][]');
  });

  it('shows nothing with no text or no card', () => {
    expect(filled('  ')).toBeNull();
    expect(filled('Hi', {}, [])).toBeNull();
  });
});
