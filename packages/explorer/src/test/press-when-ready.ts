import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

/** Presses the button named `name` once it takes a press. Edit Layout (Edit Widgets in the panel) is on the page before
 *  the saved layout is read, disabled until then, so finding it is not enough. */
export async function pressWhenReady(name: string, inside?: HTMLElement): Promise<void> {
  const button = () => (inside ? within(inside) : screen).getByRole('button', { name });
  await waitFor(() => expect(button()).toHaveProperty('disabled', false));
  fireEvent.click(button());
}
