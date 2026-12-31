// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { heldSettles } from '../../lib/settle';
import { UNUSABLE_ADDRESS } from '../../lib/url-safety';
import { ResourceLinkPanel } from './ResourceLinkPanel';

afterEach(cleanup);

it('says when Save cannot use the address typed, and saves one it can', () => {
  const onPick = vi.fn();
  render(
    <ResourceLinkPanel
      mode="url"
      current={{}}
      tabs={[]}
      currentTabId="t1"
      hostId="d1"
      onPick={onPick}
    />,
  );
  const field = screen.getByLabelText('Web address');
  fireEvent.change(field, { target: { value: 'two words' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Link' }));
  expect(onPick).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toBe(UNUSABLE_ADDRESS);
  fireEvent.change(field, { target: { value: 'example.com' } });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save Link' }));
  expect(onPick).toHaveBeenCalledWith({ kind: 'url', url: 'https://example.com' });
});

it('puts an address nobody pressed Save on into the item when it is about to shut', () => {
  const onPick = vi.fn();
  render(
    <ResourceLinkPanel
      mode="url"
      current={{}}
      tabs={[]}
      currentTabId="t1"
      hostId="d1"
      onPick={onPick}
    />,
  );
  const settle = () => heldSettles().map((run) => run());
  expect(settle()).toEqual([undefined]);
  expect(onPick).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Web address'), { target: { value: 'two words' } });
  expect(settle()).toEqual(['two words']);
  fireEvent.change(screen.getByLabelText('Web address'), { target: { value: 'example.com' } });
  expect(settle()).toEqual([undefined]);
  expect(onPick).toHaveBeenCalledWith({ kind: 'url', url: 'https://example.com' });
});
