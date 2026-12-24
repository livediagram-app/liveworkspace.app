// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FormLinkState } from '@/hooks/forms/useFormLink';
import { FormTakingResponses } from './FormSettingsParts';

// docs/specs/004-interface-design/date-fields.md "Clearing a date": Close On clears with the date box's Clear, its
// place kept so the box never moves.
const builder = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./form-builder-context', () => ({ useFormBuilder: () => builder.value }));
vi.mock('../FormMonth', () => ({ FormMonth: () => null }));
afterEach(cleanup);

function show(closesAt: number | undefined) {
  const changeForm = vi.fn();
  builder.value = { form: { closesAt }, actions: { changeForm }, problemCount: 0 };
  render(<FormTakingResponses link={{ link: null } as unknown as FormLinkState} />);
  return changeForm;
}

describe('Close On', () => {
  it('clears a set time, focus back in its box', () => {
    const changeForm = show(Date.UTC(2027, 0, 1, 9));
    fireEvent.click(screen.getByRole('button', { name: 'Clear Close On' }), { detail: 0 });
    expect(changeForm).toHaveBeenCalledOnce();
    const patch = changeForm.mock.calls[0]![0] as (f: object) => { closesAt?: number };
    expect(patch({ closesAt: 1 }).closesAt).toBeUndefined();
    expect((document.activeElement as HTMLInputElement).type).toBe('datetime-local');
  });

  it('keeps the Clear in place, hidden, with no time set', () => {
    show(undefined);
    const none = document.querySelector<HTMLButtonElement>('button[aria-label="Clear Close On"]')!;
    expect(none.disabled).toBe(true);
    expect(none.className).toContain('invisible');
  });
});
