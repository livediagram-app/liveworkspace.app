import { automationWorld, BEN, DOC } from '@liveworkspace/api-core/testing/automation-world';
import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';
import { testSocket, type TestSocket } from '@liveworkspace/automations/testing/room-world';
import type { Element } from '@livehuddle/document';
import type { AccessLevel } from '@livehuddle/api-schema';
import type { Env } from '../../types';
import { DocumentRoom } from '../document-room';

// Tests only: one Space's real room on node:sqlite, driven as the worker drives it, with sockets that say hello and
// move between tabs as the editor's do, so Tab Attendance records their visits.

export {
  ANA,
  BEN,
  DOC,
  identityOf,
  type Who,
} from '@liveworkspace/api-core/testing/automation-world';
export type { TestSocket };

export const suggestionBox = (id: string): Element =>
  ({
    id,
    type: 'shape',
    shape: 'suggestion-box',
    x: 0,
    y: 0,
    width: 64,
    height: 112,
    label: '',
  }) as unknown as Element;

export const world = automationWorld<DocumentRoom, Env, Element>({
  item: 'document',
  binding: 'DOCUMENT_ROOM',
  makeRoom: (state, env) => new DocumentRoom(state, env as Env),
  name: 'Studio',
  tab: 'Lobby',
});
export const { box } = world;

export function roomWorld(extra: Partial<Env> = {}, documentId = DOC) {
  const w = world.roomWorld(extra, documentId);
  const { room } = w;
  return {
    ...w,
    // A person's session in the room, hello said on `tab`, at this share level. `person` stands for their collab key:
    // two sessions of one person are one person on two devices.
    visit: async (
      person: string,
      tab: string,
      { name = person, level = 'edit' }: { name?: string; level?: AccessLevel } = {},
    ): Promise<TestSocket> => {
      const key = await collabKeyFor(person);
      const ws = testSocket();
      room.acceptSession(
        ws as unknown as WebSocket,
        level,
        false,
        null,
        null,
        null,
        null,
        documentId,
        null,
        key,
        null,
        name,
      );
      w.frame(ws, { kind: 'hello', participant: { name, color: '#123456', tabId: tab } });
      return ws;
    },
    // The session shows another tab.
    focus: (ws: TestSocket, tab: string) =>
      w.frame(ws, { kind: 'op', op: { kind: 'tab-focus', tabId: tab } }),
    // The session closes.
    leave: (ws: TestSocket) => {
      ws.close(1000, 'left');
      room.webSocketClose(ws as unknown as WebSocket);
    },
    // A note dropped in a tab's Suggestion Box, as a Participant would.
    drop: (tabId: string, elementId: string, text: string) =>
      w.send(
        'POST',
        `/api/documents/${documentId}/tabs/${tabId}/suggestions`,
        { elementId, text },
        { id: BEN, level: 'participate' },
      ),
  };
}
export type RoomWorld = ReturnType<typeof roomWorld>;
