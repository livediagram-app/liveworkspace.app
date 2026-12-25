// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ITEM_TYPES,
  fromLocalInput,
  localInputValue,
  type CustomFieldDef,
  type Item,
  type ItemFieldValue,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { PublicQuestion } from '@liveplanner/forms';
import { CustomFieldEditor } from './CustomFieldEditor';
import { CustomFieldForm } from './ItemTypeFieldForms';
import { CustomFieldPreview, CUSTOM_KIND_ICONS } from './CustomFieldKindParts';
import { addedField } from './AddFieldShape';
import { PlanCardFace } from './PlanCardFace';
import { planPalette } from './plan-palette';
import { QuestionControl } from '../forms/QuestionControl';
import { hasQuestionSettings } from '../forms/builder/QuestionSettings';

// Date and Time, Date Range and Phone (docs/specs/026-plan/item-types.md "Date and Time", "Date Range", "Phone"): the
// card panel's controls for each share role (an Editor and a Participant edit them, a Viewer reads them, its phone
// link still calling), Add Field's Include Time, the card face, and the form questions that ask them.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
afterEach(cleanup);

const CALL: CustomFieldDef = { id: 'f-call', label: 'Call', kind: 'datetime' };
const TRIP: CustomFieldDef = { id: 'f-trip', label: 'Trip', kind: 'daterange' };
const SLOT: CustomFieldDef = { id: 'f-slot', label: 'Slot', kind: 'daterange', withTime: true };
const PHONE: CustomFieldDef = { id: 'f-phone', label: 'Phone', kind: 'phone' };

// An Editor or a Participant edits a card's fields; a Viewer's panel draws them disabled (ItemFieldEditor).
const ROLES = [
  { role: 'Editor', disabled: false },
  { role: 'Participant', disabled: false },
  { role: 'Viewer', disabled: true },
] as const;

function panel(field: CustomFieldDef, value: unknown, disabled = false) {
  const onSave = vi.fn();
  render(
    <CustomFieldEditor
      id="f"
      field={field}
      value={value as never}
      disabled={disabled}
      onSave={onSave}
    />,
  );
  return onSave;
}

const box = (sel: string) => document.querySelectorAll<HTMLInputElement>(sel);

describe('a Date and Time in the card panel', () => {
  it('shows the moment in the viewer’s zone and saves a whole one with the zone it was set in', () => {
    const onSave = panel(CALL, '2026-10-31T17:00:00Z[Europe/London]');
    const input = box('input[type=datetime-local]')[0]!;
    expect(input.value).toBe(localInputValue('2026-10-31T17:00:00Z'));
    fireEvent.change(input, { target: { value: '2026-11-02T09:30' } });
    expect(onSave).toHaveBeenLastCalledWith(fromLocalInput('2026-11-02T09:30'));
    expect(String(onSave.mock.lastCall?.[0])).toMatch(/Z\[.+\]$/);
  });

  it('names the viewer’s zone under the box, and where it was set when that is another', () => {
    panel(CALL, '2026-10-31T17:00:00Z[Pacific/Kiritimati]');
    expect(screen.getByText(/^Your time, .* · Set as .* in Pacific\/Kiritimati$/)).toBeTruthy();
    cleanup();
    panel(CALL, undefined);
    expect(screen.queryByText(/^Your time/)).toBeNull();
  });

  it('clears when emptied, and puts the saved one back when left', () => {
    const onSave = panel(CALL, '2026-10-31T17:00:00Z');
    const input = box('input[type=datetime-local]')[0]!;
    fireEvent.change(input, { target: { value: '' } });
    expect(onSave).toHaveBeenLastCalledWith(undefined);
    input.value = '2026-12-01T10:00';
    fireEvent.blur(input);
    expect(input.value).toBe(localInputValue('2026-10-31T17:00:00Z'));
  });

  it('does not save the moment it already holds, and saves nothing when empty is emptied', () => {
    const onSave = panel(CALL, undefined);
    const input = box('input[type=datetime-local]')[0]!;
    fireEvent.change(input, { target: { value: '' } });
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('typing a Date and Time (date-fields.md "Typing and saving")', () => {
  const partial = (el: HTMLInputElement) =>
    Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true } });

  it('puts the saved moment back on Escape, which goes no further; the next one does', () => {
    const outer = vi.fn();
    const onSave = vi.fn();
    render(
      <div onKeyDown={outer}>
        <CustomFieldEditor
          id="f"
          field={CALL}
          value="2026-10-31T17:00:00Z"
          disabled={false}
          onSave={onSave}
        />
      </div>,
    );
    const input = box('input[type=datetime-local]')[0]!;
    input.focus();
    input.value = '0002-10-31T17:00';
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe(localInputValue('2026-10-31T17:00:00Z'));
    expect(outer).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(outer).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('drops a part-typed moment on leaving with a fresh box, which every browser empties', () => {
    const onSave = panel(CALL, undefined);
    const input = box('input[type=datetime-local]')[0]!;
    partial(input);
    fireEvent.blur(input);
    expect(box('input[type=datetime-local]')[0]).not.toBe(input);
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('Clear on a Date and Time (date-fields.md "Clearing a date")', () => {
  it('clears a set moment with its Clear, kept in place but hidden with none', () => {
    const onSave = panel(CALL, '2026-10-31T17:00:00Z');
    const clear = screen.getByRole('button', { name: 'Clear Call' });
    expect(clear.className).toContain('touch-target');
    fireEvent.click(clear, { detail: 0 });
    expect(onSave).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.activeElement).toBe(box('input[type=datetime-local]')[0]);
    cleanup();
    panel(CALL, undefined);
    const none = document.querySelector<HTMLButtonElement>('button[aria-label="Clear Call"]')!;
    expect(none.disabled).toBe(true);
    expect(none.className).toContain('invisible');
    fireEvent.click(none);
  });

  it('shows the cleared box at once, focus back in it', () => {
    const onSave = vi.fn();
    const { rerender } = render(
      <CustomFieldEditor
        id="f"
        field={CALL}
        value="2026-10-31T17:00:00Z"
        disabled={false}
        onSave={onSave}
      />,
    );
    const input = box('input[type=datetime-local]')[0]!;
    fireEvent.click(screen.getByRole('button', { name: 'Clear Call' }), { detail: 0 });
    rerender(
      <CustomFieldEditor id="f" field={CALL} value={undefined} disabled={false} onSave={onSave} />,
    );
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('');
  });
});

describe('a Date Range in the card panel', () => {
  it('fills both ends from the first one picked, and moves the other along when they cross', () => {
    const onSave = panel(TRIP, undefined);
    const [from, to] = box('input[type=date]');
    expect(screen.getByRole('group', { name: 'Trip' })).toBeTruthy();
    fireEvent.change(to!, { target: { value: '2026-11-02' } });
    expect(onSave).toHaveBeenLastCalledWith(['2026-11-02', '2026-11-02']);
    cleanup();
    const again = panel(TRIP, ['2026-10-31', '2026-11-02']);
    const [from2] = box('input[type=date]');
    fireEvent.change(from2!, { target: { value: '2026-11-05' } });
    expect(again).toHaveBeenLastCalledWith(['2026-11-05', '2026-11-05']);
    expect(from).toBeTruthy();
  });

  it('clears the range when either end is cleared', () => {
    const onSave = panel(TRIP, ['2026-10-31', '2026-11-02']);
    const [, to] = box('input[type=date]');
    fireEvent.change(to!, { target: { value: '' } });
    expect(onSave).toHaveBeenLastCalledWith(undefined);
  });

  it('has one Clear for the range, after To, which clears it', () => {
    const onSave = panel(TRIP, ['2026-10-31', '2026-11-02']);
    const clears = screen.getAllByRole('button', { name: /^Clear/ });
    expect(clears.map((b) => b.getAttribute('aria-label'))).toEqual(['Clear Trip']);
    const group = screen.getByRole('group', { name: 'Trip' });
    // From, To, then Clear, in reading order.
    expect([...group.querySelectorAll('input, button')].at(-1)).toBe(clears[0]);
    fireEvent.click(clears[0]!, { detail: 0 });
    expect(onSave).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.activeElement).toBe(document.getElementById('f'));
  });

  // A range whose saves land, as the card panel's do.
  function Range({ field }: { field: CustomFieldDef }) {
    const [value, setValue] = useState<ItemFieldValue | undefined>(undefined);
    return (
      <CustomFieldEditor
        id="f"
        field={field}
        value={value}
        disabled={false}
        onSave={(v) => setValue(v)}
      />
    );
  }

  it.each([
    { field: TRIP, type: 'date', from: '2026-12-20', to: '2026-12-24' },
    { field: SLOT, type: 'datetime-local', from: '2026-12-20T09:00', to: '2026-12-24T17:00' },
  ])(
    'empties both boxes of a $field.label range on Clear, focus back in From',
    ({ field, type, from, to }) => {
      render(<Range field={field} />);
      const [a, b] = box(`input[type=${type}]`);
      fireEvent.change(a!, { target: { value: from } });
      fireEvent.change(b!, { target: { value: to } });
      a!.focus();
      expect(a!.value).toBe(from);
      fireEvent.click(screen.getByRole('button', { name: `Clear ${field.label}` }), { detail: 0 });
      expect(a!.value).toBe('');
      expect(b!.value).toBe('');
      expect(document.activeElement).toBe(a);
    },
  );

  // date-fields.md "Typing and saving": typing 15 passes through the 1st, a whole day that saves at once.
  it('gives the other end back when typing an end only passed it on the way', () => {
    const saved: (ItemFieldValue | undefined)[] = [];
    function Saving() {
      const [value, setValue] = useState<ItemFieldValue | undefined>(['2026-12-10', '2026-12-20']);
      return (
        <CustomFieldEditor
          id="f"
          field={TRIP}
          value={value}
          disabled={false}
          onSave={(v) => {
            saved.push(v);
            setValue(v);
          }}
        />
      );
    }
    render(<Saving />);
    const [, to] = box('input[type=date]');
    to!.focus();
    fireEvent.change(to!, { target: { value: '2026-12-01' } });
    fireEvent.change(to!, { target: { value: '2026-12-15' } });
    expect(saved.at(-1)).toEqual(['2026-12-10', '2026-12-15']);
    // Left on a day before the start, the start does move, and the next typing begins from there.
    fireEvent.change(to!, { target: { value: '2026-12-01' } });
    fireEvent.blur(to!);
    fireEvent.change(to!, { target: { value: '2026-12-15' } });
    expect(saved.at(-1)).toEqual(['2026-12-01', '2026-12-15']);
  });

  it('empties From once a clear that lands later arrives, focus in it all along', () => {
    const onSave = vi.fn();
    const value = ['2026-12-20', '2026-12-24'];
    const { rerender } = render(
      <CustomFieldEditor id="f" field={TRIP} value={value} disabled={false} onSave={onSave} />,
    );
    const [a, b] = box('input[type=date]');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Trip' }), { detail: 0 });
    expect(onSave).toHaveBeenCalledWith(undefined);
    expect(document.activeElement).toBe(a);
    rerender(
      <CustomFieldEditor id="f" field={TRIP} value={undefined} disabled={false} onSave={onSave} />,
    );
    expect(a!.value).toBe('');
    expect(b!.value).toBe('');
    // Typing goes on as before afterwards: a change from elsewhere waits while From has focus.
    fireEvent.change(a!, { target: { value: '2027-01-02' } });
    rerender(
      <CustomFieldEditor
        id="f"
        field={TRIP}
        value={['2027-02-01', '2027-02-02']}
        disabled={false}
        onSave={onSave}
      />,
    );
    expect(a!.value).toBe('2027-01-02');
  });

  it('keeps a timed range one Clear too, hidden while it is empty', () => {
    const onSave = panel(SLOT, undefined);
    const none = document.querySelector<HTMLButtonElement>('button[aria-label="Clear Slot"]')!;
    expect(none.disabled).toBe(true);
    expect(document.querySelectorAll('button')).toHaveLength(1);
    fireEvent.click(none);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('asks a time at each end with Include Time, and shows a range of the other shape empty', () => {
    const onSave = panel(SLOT, ['2026-10-31', '2026-11-02']);
    const [from, to] = box('input[type=datetime-local]');
    expect(from!.value).toBe('');
    expect(to!.value).toBe('');
    fireEvent.change(from!, { target: { value: '2026-10-31T09:00' } });
    const at = fromLocalInput('2026-10-31T09:00')!;
    expect(onSave).toHaveBeenLastCalledWith([at, at]);
  });
});

describe('a Phone in the card panel', () => {
  it('keeps a number as typed and calls it through its tel: link', () => {
    const onSave = panel(PHONE, '+44 20 7946 0958');
    expect(screen.getByRole('link', { name: 'Call +44 20 7946 0958' }).getAttribute('href')).toBe(
      'tel:+442079460958',
    );
    const input = box('input[type=tel]')[0]!;
    expect(input.inputMode).toBe('tel');
    fireEvent.blur(input, { target: { value: 'call me' } });
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.blur(input, { target: { value: ' (020) 7946-0958 ' } });
    expect(onSave).toHaveBeenLastCalledWith('(020) 7946-0958');
    fireEvent.blur(input, { target: { value: '' } });
    expect(onSave).toHaveBeenLastCalledWith(undefined);
  });

  it('has no link without a number', () => {
    panel(PHONE, undefined);
    expect(screen.queryByRole('link')).toBeNull();
    const input = box('input[type=tel]')[0]!;
    fireEvent.blur(input, { target: { value: '' } });
  });
});

describe.each(ROLES)('for a $role', ({ disabled }) => {
  it(disabled ? 'reads every new field, the phone still calling' : 'edits every new field', () => {
    panel(CALL, '2026-10-31T17:00:00Z', disabled);
    panel(SLOT, ['2026-10-31T09:00:00Z', '2026-10-31T17:00:00Z'], disabled);
    panel(PHONE, '+44 20 7946 0958', disabled);
    const inputs = [...box('input')];
    expect(inputs).toHaveLength(4);
    for (const input of inputs) expect(input.disabled).toBe(disabled);
    expect(screen.getByRole('link', { name: 'Call +44 20 7946 0958' })).toBeTruthy();
    // A Viewer can't change them, so has nothing to clear.
    expect(screen.queryAllByRole('button', { name: /^Clear/ })).toHaveLength(disabled ? 0 : 2);
  });
});

describe('Add Field and the type editor', () => {
  // item-types.md "Fields and Tabs": Add Field, Variants: Date and Time Range is a field type of its own.
  it('has no Include Time switch in a Date Range’s form', () => {
    render(<CustomFieldForm field={SLOT} onChange={vi.fn()} />);
    expect(screen.queryByRole('switch', { name: 'Include Time' })).toBeNull();
  });

  it('keeps Include Time only on a Date Range', () => {
    expect(addedField({ label: ' Slot ', kind: 'daterange', withTime: true })).toMatchObject({
      label: 'Slot',
      withTime: true,
    });
    expect(
      addedField({ label: 'Call', kind: 'datetime', withTime: true }).withTime,
    ).toBeUndefined();
  });

  it('previews each kind with a sample of its own', () => {
    for (const [kind, sample] of [
      ['datetime', 'Fri 31 Oct, 17:00'],
      ['phone', '+44 20 7946 0958'],
    ] as const) {
      render(<CustomFieldPreview label="X" kind={kind} options={[]} />);
      expect(screen.getByText(sample)).toBeTruthy();
      cleanup();
    }
    render(<CustomFieldPreview label="X" kind="daterange" options={[]} />);
    expect(screen.getByText('31 Oct')).toBeTruthy();
    cleanup();
    render(<CustomFieldPreview label="X" kind="daterange" options={[]} withTime />);
    expect(screen.getByText('31 Oct, 09:00')).toBeTruthy();
    expect(CUSTOM_KIND_ICONS.datetime).toBeTruthy();
  });
});

describe('the card face', () => {
  const by = { id: 'p', name: 'Sam', color: '#000000' };
  const event: ItemTypeDef = {
    ...ITEM_TYPES[1],
    id: 'event',
    label: 'Event',
    fields: ['title', 'status', 'f-call', 'f-trip', 'f-phone'],
    custom: [CALL, TRIP, PHONE],
    display: { detailed: { body: ['f-call', 'f-trip', 'f-phone'] } },
  };
  const face = (fields: Item['fields'], muted = false) =>
    render(
      <PlanCardFace
        item={{
          id: 'e',
          type: 'event',
          key: 1,
          rank: 'i',
          fields: { title: 'Launch', ...fields },
          rev: 1,
          createdAt: 0,
          updatedAt: 0,
          createdBy: by,
          updatedBy: by,
        }}
        palette={planPalette('light')}
        fields={[]}
        typeOverride={event}
        muted={muted}
      />,
    );

  it('draws a past moment and a past range as overdue', () => {
    face({
      'f-call': '2020-01-03T17:00:00Z[Europe/London]',
      'f-trip': ['2020-01-01', '2020-01-02'],
    });
    expect(screen.getByText(/^Call: .*, overdue$/)).toBeTruthy();
    expect(screen.getByText(/^Trip: .*, overdue$/)).toBeTruthy();
  });

  it('draws a coming one quietly, never overdue on a done card, and a phone as typed', () => {
    face({ 'f-call': '2999-01-01T09:00:00Z', 'f-phone': '+44 20 7946 0958' });
    expect(screen.getByText(/^Call:/).textContent).not.toContain('overdue');
    expect(screen.getByText('Phone: +44 20 7946 0958')).toBeTruthy();
    cleanup();
    face({ 'f-call': '2020-01-03T17:00:00Z' }, true);
    expect(screen.getByText(/^Call:/).textContent).not.toContain('overdue');
  });
});

describe('the form questions', () => {
  it('gives a Date Range question its settings (Include Time), and a required Phone or Date and Time none', () => {
    expect(hasQuestionSettings({ id: 'q', type: 'daterange', prompt: 'Q' })).toBe(true);
    expect(hasQuestionSettings({ id: 'q', type: 'datetime', prompt: 'Q', required: true })).toBe(
      false,
    );
    expect(hasQuestionSettings({ id: 'q', type: 'phone', prompt: 'Q', required: true })).toBe(
      false,
    );
    expect(hasQuestionSettings({ id: 'q', type: 'phone', prompt: 'Q' })).toBe(false);
  });
  const q = (
    type: PublicQuestion['type'],
    extra: Partial<PublicQuestion> = {},
  ): PublicQuestion => ({
    id: 'q',
    type,
    prompt: 'Q',
    ...extra,
  });
  const control = (question: PublicQuestion, value: unknown) => {
    const onChange = vi.fn();
    render(
      <QuestionControl
        question={question}
        value={value}
        other=""
        onChange={onChange}
        onOther={vi.fn()}
        labelledBy="p"
        controlId="c"
      />,
    );
    return onChange;
  };

  it('asks a phone in a tel box with the phone keypad', () => {
    const onChange = control(q('phone'), '');
    const input = box('input[type=tel]')[0]!;
    expect(input.autocomplete).toBe('tel');
    expect(input.placeholder).toBe('+44 20 7946 0958');
    fireEvent.change(input, { target: { value: '+44 20' } });
    expect(onChange).toHaveBeenLastCalledWith('+44 20');
  });

  it('sends a moment as its instant in the respondent’s zone', () => {
    const onChange = control(q('datetime'), '2026-10-31T17:00:00Z');
    const input = box('input[type=datetime-local]')[0]!;
    expect(input.value).toBe(localInputValue('2026-10-31T17:00:00Z'));
    fireEvent.change(input, { target: { value: '2026-11-01T08:15' } });
    expect(onChange).toHaveBeenLastCalledWith(fromLocalInput('2026-11-01T08:15'));
    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('sends a range as its two ends, or nothing when both are empty', () => {
    const onChange = control(q('daterange'), ['2026-10-31', '']);
    const [from, to] = box('input[type=date]');
    expect(screen.getByText('From')).toBeTruthy();
    fireEvent.change(to!, { target: { value: '2026-11-02' } });
    expect(onChange).toHaveBeenLastCalledWith(['2026-10-31', '2026-11-02']);
    fireEvent.change(from!, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('clears a date, a moment and a range with a Clear beside it', () => {
    let onChange = control(q('date'), '2026-12-24');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Q' }), { detail: 0 });
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(document.activeElement).toBe(document.getElementById('c'));
    cleanup();
    onChange = control(q('datetime'), '2026-10-31T17:00:00Z');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Q' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    cleanup();
    onChange = control(q('daterange'), ['', '2026-11-02']);
    expect(screen.getAllByRole('button', { name: /^Clear/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear Q' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    // To's label names its box alone.
    expect(screen.getByLabelText('To')).toBe(document.getElementById('c-to'));
  });

  it('keeps an empty answer’s Clear hidden, and a builder’s disabled preview has none', () => {
    control(q('date'), '');
    expect(document.querySelector<HTMLButtonElement>('button')!.disabled).toBe(true);
    cleanup();
    render(
      <QuestionControl
        question={q('date')}
        value="2026-12-24"
        other=""
        onChange={vi.fn()}
        onOther={vi.fn()}
        labelledBy="p"
        controlId="c"
        disabled
      />,
    );
    expect(document.querySelector('button')).toBeNull();
  });

  // date-fields.md "Typing and saving": each digit of a year reads as a whole date, 0002 first.
  it.each([
    { type: 'date' as const, value: '2026-12-24', time: '' },
    { type: 'datetime' as const, value: fromLocalInput('2026-12-24T09:00')!, time: 'T09:00' },
  ])('keeps a $type answer while its year is typed again', ({ type, value, time }) => {
    const onChange = control(q(type), value);
    const input = document.getElementById('c') as HTMLInputElement;
    fireEvent.change(input, { target: { value: `0002-12-24${time}` } });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe(`0002-12-24${time}`);
    fireEvent.change(input, { target: { value: `2027-12-24${time}` } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      time ? fromLocalInput(`2027-12-24${time}`) : '2027-12-24',
    );
  });

  it('sends a timed range’s ends as instants', () => {
    const onChange = control(q('daterange', { withTime: true }), undefined);
    const [from, to] = box('input[type=datetime-local]');
    fireEvent.change(from!, { target: { value: '2026-10-31T09:00' } });
    expect(onChange).toHaveBeenLastCalledWith([fromLocalInput('2026-10-31T09:00'), '']);
    fireEvent.change(to!, { target: { value: '2026-10-31T17:00' } });
    expect(onChange).toHaveBeenLastCalledWith(['', fromLocalInput('2026-10-31T17:00')]);
  });
});
