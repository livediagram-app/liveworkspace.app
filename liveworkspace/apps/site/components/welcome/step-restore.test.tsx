// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { PhoneHost } from '@liveworkspace/settings-ui/welcome';
import { ConnectStep } from './ConnectStep';
import { StartStep } from './StartStep';

// A step's button that leaves the welcome for another page (liveworkspace/docs/specs/003-accounts/onboarding.md "The
// flow") is let go when Back brings the page out of the browser's cache, as it was left (busy-buttons.md).

const comeBack = () => {
  const back = new Event('pageshow');
  Object.defineProperty(back, 'persisted', { value: true });
  act(() => void window.dispatchEvent(back));
};

afterEach(cleanup);

it('lets Google Sign-In’s Connect go', async () => {
  render(
    <ConnectStep
      drive={null as never}
      signInMethods={async () => ({ google: 'available' }) as never}
      connectGoogle={async () => true}
      phone={
        {
          app: 'liveworkspace',
          request: async () => ({ ok: true, data: { publicKey: null, devices: [] } }),
        } as unknown as PhoneHost
      }
      support="ready"
      here={() => 'https://www.liveworkspace.app/welcome'}
    />,
  );
  const connect = await screen.findByRole<HTMLButtonElement>('button', { name: 'Connect' });
  await act(async () => void fireEvent.click(connect));
  expect(connect.disabled).toBe(true);
  comeBack();
  expect(connect.disabled).toBe(false);
});

it('lets All Templates go', async () => {
  render(
    <StartStep
      app="livediagram"
      template={null}
      onPick={vi.fn()}
      filter="livediagram"
      onFilter={vi.fn()}
      onAllTemplates={vi.fn()}
      importHref={() => null}
    />,
  );
  const all = await screen.findByRole<HTMLButtonElement>('button', { name: /All Templates/ });
  fireEvent.click(all);
  expect(all.disabled).toBe(true);
  comeBack();
  expect(all.disabled).toBe(false);
});
