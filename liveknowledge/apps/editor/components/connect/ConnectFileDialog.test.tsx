// @vitest-environment jsdom

// Connect File from the page tree (docs/specs/030-knowledgebase/links-and-embeds.md "Connected files in the sidebar"):
// the shared Connect File wizard (liveworkspace/docs/specs/004-index/connected-tabs.md "The Connect File wizard", Work
// Tracker 1814), as a knowledgebase: a Diagram suggested first, a new file named after the knowledgebase and added as
// a sidebar row, and Connect an Existing File saying where the row goes.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionMade } from '@liveworkspace/index-client';
import { ConnectFileDialog, connectRowLine } from './ConnectFileDialog';

afterEach(cleanup);

const MADE: ConnectionMade = {
  connection: { id: 'cn_abcdefghijklmnopqrstuvwx', app: 'livediagram', itemId: 'd1' },
  name: 'Team Handbook Diagram',
  level: 'edit',
  reverse: null,
};

function setup(parentName: string | null = null) {
  const client = {
    listItems: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
    makeConnection: vi.fn(),
    makeBeside: vi.fn().mockResolvedValue(MADE),
    takeBackConnection: vi.fn(),
    deleteItem: vi.fn(),
  };
  const props = {
    hostId: 'kb-1',
    hostTitle: 'Team Handbook',
    hostManaged: true,
    connected: new Map<string, string>(),
    parentName,
    grant: () => Promise.resolve('grant'),
    addRow: vi.fn().mockResolvedValue(undefined),
    onConnected: vi.fn(),
    onGoTo: vi.fn(),
    onOpenExplorer: vi.fn(),
    onClose: vi.fn(),
    client,
  };
  render(<ConnectFileDialog {...props} />);
  return { props, client };
}

describe("liveknowledge's Connect File", () => {
  it('creates a new diagram beside the knowledgebase and adds it as a row', async () => {
    const { props, client } = setup();
    const create = screen.getByRole('button', { name: 'Create Something New' });
    expect(create.textContent).toContain('Suggested: Diagram');
    fireEvent.click(create);
    fireEvent.click(await screen.findByRole('button', { name: /^Diagram, / }));
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Name' });
    expect(name.value).toBe('Team Handbook Diagram');
    fireEvent.click(screen.getByRole('button', { name: 'Create Diagram' }));
    await waitFor(() => expect(props.onConnected).toHaveBeenCalled());
    expect(client.makeBeside.mock.calls[0]![1]).toMatchObject({
      kind: 'diagram',
      name: 'Team Handbook Diagram',
    });
    const tabId = props.addRow.mock.calls[0]![1] as string;
    expect(tabId).toMatch(/^[0-9a-f-]{36}$/);
    expect(props.addRow).toHaveBeenCalledWith(MADE, tabId);
    expect(props.onConnected).toHaveBeenCalledWith(tabId, MADE);
    expect(props.onClose).toHaveBeenCalled();
  });

  it('says where the row goes under Connect an Existing File', async () => {
    setup('Onboarding');
    fireEvent.click(screen.getByRole('button', { name: 'Connect an Existing File' }));
    expect(await screen.findByText(connectRowLine('Onboarding'))).toBeTruthy();
    expect(connectRowLine(null)).toBe(
      'Adds a file from another app to the sidebar. Clicking it opens the file in a new tab.',
    );
  });
});
