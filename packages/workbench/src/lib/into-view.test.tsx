// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { intoView } from './into-view';

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

it('brings a line into view as it appears, once, and bears a browser that cannot', () => {
  const line = (words: string | null) => (words ? <p ref={intoView}>{words}</p> : null);
  const { rerender } = render(line('Refused'));
  rerender(line(null));
  const scroll = vi.fn();
  HTMLElement.prototype.scrollIntoView = scroll;
  rerender(line('Refused again'));
  rerender(line('Refused once more'));
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
});
