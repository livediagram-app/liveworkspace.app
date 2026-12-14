// @vitest-environment jsdom
// Send to Diagram's text toolbar button (liveworkspace/docs/specs/004-index/send-to-diagram.md): offered only while the
// editor's host is up, may send and was given a drafter; it sends the words picked, else the element's whole text.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@liveworkspace/workbench/lib/index-client', () => ({
  indexClient: { planSends: vi.fn().mockResolvedValue({ sends: [] }) },
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useToast', () => ({
  useToast: () => ({ success: vi.fn() }),
}));

import { setSendSource } from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { setSendHere } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';
import {
  onSendToDiagram,
  setDiagramDrafter,
  type DiagramSendRequest,
} from '@liveworkspace/workbench/components/send-to-diagram/send-to-diagram-entry';
import { SendWordsToDiagramButton } from './SendWordsToDiagramButton';

const drafter = vi.fn().mockResolvedValue({ nodes: [{ id: 'a', label: 'A' }], edges: [] });
const up = () => {
  setSendSource('K', null, { planSends: vi.fn().mockResolvedValue({ sends: [] }) });
  setSendHere({ app: 'liveknowledge', tabId: 't1' });
  setDiagramDrafter(drafter);
};

afterEach(() => {
  cleanup();
  setDiagramDrafter(null);
  setSendHere(null);
  setSendSource(null);
  window.getSelection()?.removeAllRanges();
});

describe('the text toolbar button', () => {
  it('shows only when it can send, and sends the whole text with nothing picked', () => {
    const { container, rerender } = render(
      <SendWordsToDiagramButton elementId="e1" wholeText="All the words" className="b" />,
    );
    expect(container.querySelector('[data-send-to-diagram]')).toBeNull();
    up();
    const heard: DiagramSendRequest[] = [];
    const stop = onSendToDiagram((r) => heard.push(r));
    rerender(<SendWordsToDiagramButton elementId="e1" wholeText="All the words" className="b" />);
    const button = screen.getByRole('button', { name: 'Send the words to a diagram' });
    fireEvent.mouseDown(button);
    fireEvent.click(button);
    expect(heard[0]).toMatchObject({ words: 'All the words', elementId: 'e1' });
    stop();
  });

  it('sends the words a touch press started on, though the tap cleared them', () => {
    up();
    const heard: DiagramSendRequest[] = [];
    const stop = onSendToDiagram((r) => heard.push(r));
    render(<SendWordsToDiagramButton elementId="e1" wholeText="All the words" className="b" />);
    const button = screen.getByRole('button', { name: 'Send the words to a diagram' });
    const picked = vi
      .spyOn(window, 'getSelection')
      .mockReturnValue({ toString: () => 'A to B' } as Selection);
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    picked.mockRestore();
    fireEvent.click(button);
    expect(heard[0]).toMatchObject({ words: 'A to B', elementId: 'e1' });
    stop();
  });
});
