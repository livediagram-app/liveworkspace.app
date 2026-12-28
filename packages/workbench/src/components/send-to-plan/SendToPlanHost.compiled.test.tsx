// @vitest-environment jsdom
// Sending again (liveworkspace/docs/specs/004-index/send-to-diagram.md "Sending again") as the editors build it, through
// the React Compiler: a place sent once is offered Update when it is sent again.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';

vi.mock('../../lib/index-client', () => ({
  indexClient: {
    planSends: vi.fn().mockResolvedValue({ sends: [] }),
    diagramSends: vi.fn().mockResolvedValue({ sends: [] }),
    linkedTabs: vi.fn().mockResolvedValue({ source: 'can', target: 'can' }),
    listItems: vi.fn().mockResolvedValue({ items: [] }),
  },
}));
vi.mock('../../hooks/ui/useToast', () => ({ useToast: () => ({ success: vi.fn() }) }));

import { addDiagramSend } from '../send-to-diagram/diagram-send-store';
import { sendWordsToDiagram } from '../send-to-diagram/send-to-diagram-entry';

const { SendToPlanHost } = await vi.importActual<typeof import('./SendToPlanHost')>(
  './SendToPlanHost?compiled',
);

beforeAll(async () => {
  await import('../send-to-diagram/SendToDiagramDialog');
});
afterEach(cleanup);

it('offers Update for a place already sent from here', async () => {
  render(
    <SendToPlanHost
      app="liveknowledge"
      itemId="kb"
      title="Handbook"
      tabId="t1"
      enabled
      diagram={vi.fn()}
    />,
  );
  const send = () =>
    act(() => {
      sendWordsToDiagram({ text: 'Offer, laptop', elementId: 'b1', label: 'Joining' });
    });
  send();
  await screen.findByRole('dialog');
  expect(screen.queryByText('Onboarding diagram')).toBeNull();
  act(() => screen.getByRole('button', { name: 'Cancel' }).click());
  act(() =>
    addDiagramSend({
      id: 'ds_1',
      ref: 't1:b1',
      diagram: { id: 'D', title: 'Onboarding diagram' },
      tabId: 'tab-1',
      link: 'https://ld/document/D#t=tab-1',
      at: 1,
    }),
  );
  send();
  expect(await screen.findByText('Onboarding diagram')).toBeTruthy();
});
