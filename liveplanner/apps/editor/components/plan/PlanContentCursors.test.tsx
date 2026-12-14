// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPeerMotion, type PeerRowsSource } from '@/lib/peer-motion';
import { ContentCursorsProvider, PlanContentCursors } from './PlanContentCursors';

// docs/specs/012-collaboration/README.md "Cursors on board and sheet tabs": the page sends this person's pointer in
// its own terms, and draws peers' there.
const ana = { id: 'p-ana', name: 'Ana', color: '#2563eb' };

function source(cursorSpace: PeerRowsSource['cursorSpace']): PeerRowsSource {
  return {
    motion: createPeerMotion(),
    livePresenceById: new Map([[ana.id, ana as never]]),
    selfId: 'me',
    activeId: 't1',
    cursorsHidden: false,
    cursorSpace,
  };
}

function page(peers: PeerRowsSource, send = vi.fn()) {
  const view = render(
    <ContentCursorsProvider peers={peers} send={send}>
      <div data-testid="content">
        <div data-plan-card="c1">Card</div>
        <PlanContentCursors />
      </div>
    </ContentCursorsProvider>,
  );
  return { view, send };
}

describe('PlanContentCursors', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('sends the pointer over the page with the card under it, and takes it away on leaving', () => {
    // jsdom lays nothing out: every box is 100 by 50 at the page's corner.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 50,
    } as DOMRect);
    const { send, view } = page(source('content'));
    fireEvent.pointerMove(view.getByText('Card'), { clientX: 10, clientY: 5 });
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ anchor: expect.objectContaining({ id: 'card:c1' }) }),
      'content',
    );
    fireEvent.pointerLeave(view.getByTestId('content'));
    expect(send).toHaveBeenLastCalledWith(null, 'content');
  });

  it("draws a peer's cursor on a Board or Sheet tab, and nothing where the canvas carries them", () => {
    const peers = source('content');
    const { view } = page(peers);
    act(() => peers.motion.cursors.set(new Map([[ana.id, { tabId: 't1', x: 40, y: 30 }]])));
    expect(view.container.querySelector('[data-plan-content-cursors]')?.textContent).toContain(
      'Ana',
    );
    const canvas = page(source('canvas'));
    expect(canvas.view.container.querySelector('[data-plan-content-cursors]')).toBeNull();
  });
});
