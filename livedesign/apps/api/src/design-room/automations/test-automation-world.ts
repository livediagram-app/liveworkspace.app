import { automationWorld } from '@liveworkspace/api-core/testing/automation-world';
import type { Element } from '@livedesign/design';
import type { Env } from '../../types';
import { DesignRoom } from '../design-room';

// Tests only: one design's real room on node:sqlite, driven as the worker drives it.

export {
  ANA,
  BEN,
  DOC,
  identityOf,
  type Who,
} from '@liveworkspace/api-core/testing/automation-world';
export type { TestSocket } from '@liveworkspace/automations/testing/room-world';

export const world = automationWorld<DesignRoom, Env, Element>({
  item: 'design',
  binding: 'DESIGN_ROOM',
  makeRoom: (state, env) => new DesignRoom(state, env as Env),
  name: 'Launch',
  tab: 'Letter',
});
export const { box, roomWorld } = world;
export type RoomWorld = ReturnType<typeof roomWorld>;
