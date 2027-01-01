// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { onScreen } from '@/test/on-screen';
import { ScaleDialog } from './ScaleDialog';

afterEach(cleanup);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const step = (n: number, value: string) =>
  fireEvent.change(screen.getByLabelText(`Step ${n}`), { target: { value } });

it('takes two steps or more, each with a word of its own', async () => {
  const onClose = vi.fn();
  const page = onScreen(<ScaleDialog onClose={onClose} />);
  const save = screen.getByRole('button', { name: 'Save Scale' });
  press('Add Step');
  expect(save.hasAttribute('disabled')).toBe(true);
  step(6, 'strong');
  expect(screen.getByText('Each step needs its own word.')).toBeTruthy();
  for (const n of [6, 5, 4, 3]) press(`Remove step ${n}`);
  expect(screen.getByRole('button', { name: 'Remove step 2' }).hasAttribute('disabled')).toBe(true);
  step(1, 'Not Yet');
  step(2, 'There');
  fireEvent.click(save);
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(page.file().details.scale).toEqual(['Not Yet', 'There']);
});

it('goes back to 1 to 5, and says what the plan allows', async () => {
  const page = onScreen(<ScaleDialog onClose={vi.fn()} />);
  step(1, 'Low');
  page.refuseWith({ status: 402, body: { error: 'scale_limit' } });
  press('Save Scale');
  await waitFor(() => expect(page.asked).toHaveLength(1));
  press('Use 1 to 5');
  expect(screen.getByLabelText<HTMLInputElement>('Step 1').value).toBe('Well Below');
});
