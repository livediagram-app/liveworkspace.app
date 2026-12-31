import { automationWorld } from '@liveworkspace/api-core/testing/automation-world';
import type { Element } from '@liveknowledge/document';
import type { Env } from '../../types';
import { DocumentRoom } from '../document-room';

// Tests only: one document's real room on node:sqlite, driven as the worker drives it.

export {
  ANA,
  BEN,
  DOC,
  identityOf,
  type Who,
} from '@liveworkspace/api-core/testing/automation-world';
export type { TestSocket } from '@liveworkspace/automations/testing/room-world';

export const world = automationWorld<
  DocumentRoom,
  Env,
  Element,
  { id: string; name: string; elements: Element[]; knowledge?: unknown }
>({
  item: 'document',
  binding: 'DOCUMENT_ROOM',
  makeRoom: (state, env) => new DocumentRoom(state, env as Env),
  name: 'Launch',
  tab: 'Letter',
  // Agents write here (docs/specs/030-knowledgebase/ai-editing.md), so the test token holds `write`.
  created: { knowledgeSettings: { reviewEvery: 90, aiEditing: 'unverified' } },
});
export const { box, roomWorld } = world;
export type RoomWorld = ReturnType<typeof roomWorld>;
