// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckboxFieldControl } from './CheckboxField';
import { CustomFieldEditor } from './CustomFieldEditor';
import { CustomFieldPreview } from './CustomFieldKindParts';
import { ItemDetailsRow } from './ItemPanelLayout';

// docs/specs/026-plan/item-types.md "Checkbox": a field box holding the tick box and Checked or Not checked, a real
// label wrapping a real checkbox, the same control on every card and in the type editor's previews.
afterEach(cleanup);

function Live({
  start = false,
  onSave = vi.fn(),
}: {
  start?: boolean;
  onSave?: (v: unknown) => void;
}) {
  const [value, setValue] = useState<true | undefined>(start || undefined);
  return (
    <CustomFieldEditor
      id="f"
      field={{ id: 'f-reg', label: 'Regression', kind: 'checkbox' }}
      value={value}
      disabled={false}
      onSave={(v) => {
        setValue(v as true | undefined);
        onSave(v);
      }}
    />
  );
}

describe('the checkbox field control', () => {
  it('is a checkbox named by the field with the words beside it, toggled by a press anywhere on the box', async () => {
    const onSave = vi.fn();
    const { container } = render(<Live onSave={onSave} />);
    const box = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Regression' });
    expect(box.checked).toBe(false);
    expect(screen.getByText('Not checked')).toBeTruthy();
    const label = container.querySelector('label')!;
    expect(label.contains(box)).toBe(true);
    expect(label.getAttribute('data-checkbox-field')).toBe('unchecked');
    // The 32 px box, full width and 44 px on a phone.
    expect(label.className).toContain('h-8');
    expect(label.className).toContain('max-sm:h-11');
    expect(label.className).toContain('max-sm:w-full');
    expect(label.className).toContain('cursor-pointer');
    expect(label.className).toContain('has-[:focus-visible]:ring-2');
    // A press on the words toggles it, and they change at once.
    fireEvent.click(screen.getByText('Not checked'));
    expect(await screen.findByText('Checked')).toBeTruthy();
    expect(onSave).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    expect(label.getAttribute('data-checkbox-field')).toBe('checked');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(await screen.findByText('Not checked')).toBeTruthy();
    expect(onSave).toHaveBeenLastCalledWith(undefined);
  });

  it('reads as the state in words for someone who may not edit the card', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CheckboxFieldControl label="Approved" checked disabled onChange={onChange} />,
    );
    const box = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Approved' });
    expect(box.disabled).toBe(true);
    expect(box.checked).toBe(true);
    expect(screen.getByText('Checked')).toBeTruthy();
    const label = container.querySelector('label')!;
    expect(label.className).toContain('cursor-default');
    expect(label.className).toContain('border-transparent');
    expect(label.className).not.toContain('hover:');
    fireEvent.click(label);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('draws as a picture, with no checkbox to focus, where nothing can change it', () => {
    render(<CheckboxFieldControl label="Approved" checked={false} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('Not checked')).toBeTruthy();
  });

  it('sits at the top of its Details row so it lines up with the label’s first line', () => {
    const { container } = render(
      <ItemDetailsRow label="Approved by legal for the EU launch">
        <CheckboxFieldControl label="Approved" checked onChange={() => {}} />
      </ItemDetailsRow>,
    );
    const value = container.querySelector('[data-checkbox-field]')!.parentElement!;
    expect(value.className).toContain('has-[[data-checkbox-field]]:self-start');
  });

  it('shows in the type editor’s field preview', () => {
    render(<CustomFieldPreview label="Regression" kind="checkbox" options={[]} />);
    expect(screen.getByText('Checked')).toBeTruthy();
  });
});
