// @vitest-environment jsdom

// Describe a Form's entry with No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"; docs/specs/030-forms/
// describe-a-form.md "No AI"): gone while AI is off, an open dialog with it, and back with AI.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';

vi.mock('next/dynamic', () => ({
  default: () => () => <div role="dialog" aria-label="Describe a Form" />,
}));

import { DescribeFormButton } from './DescribeFormButton';

afterEach(() => {
  cleanup();
  setAiOff(false);
});

describe('Describe a Form with No AI', () => {
  it('hides its button and closes its dialog while AI is off, and is back with AI', async () => {
    render(<DescribeFormButton className="" />);
    act(() => screen.getByRole('button', { name: 'Describe a Form' }).click());
    expect(await screen.findByRole('dialog', { name: 'Describe a Form' })).toBeTruthy();
    act(() => setAiOff(true));
    expect(screen.queryByRole('button', { name: 'Describe a Form' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => setAiOff(false));
    expect(await screen.findByRole('button', { name: 'Describe a Form' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
