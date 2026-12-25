// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { SearchInput } from './SearchInput';

function Harness() {
  const [value, setValue] = useState('arrow');
  return (
    <SearchInput
      value={value}
      onChange={setValue}
      placeholder="Find"
      ariaLabel="Find a shape"
      clearAriaLabel="Clear Search"
      clearDescription="Show every shape again."
    />
  );
}

it('clearing puts focus back in the box, as its button goes with the words', () => {
  render(<Harness />);
  const clear = screen.getByRole('button', { name: 'Clear Search' });
  clear.focus();
  fireEvent.click(clear);
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Find a shape' });
  expect(box.value).toBe('');
  expect(document.activeElement).toBe(box);
  expect(screen.queryByRole('button', { name: 'Clear Search' })).toBeNull();
});
