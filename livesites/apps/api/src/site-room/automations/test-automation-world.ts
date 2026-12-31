import { automationWorld } from '@liveworkspace/api-core/testing/automation-world';
import type { Element, Tab } from '@livesites/design';
import type { Env } from '../../types';
import { SiteRoom } from '../site-room';

// Tests only: one site's real room on node:sqlite, driven as the worker drives it.

export {
  ANA,
  BEN,
  DOC,
  identityOf,
  type Who,
} from '@liveworkspace/api-core/testing/automation-world';
export type { TestSocket } from '@liveworkspace/automations/testing/room-world';

export const world = automationWorld<
  SiteRoom,
  Env,
  Element,
  Pick<Tab, 'id' | 'name' | 'elements' | 'site'>
>({
  item: 'site',
  binding: 'SITE_ROOM',
  makeRoom: (state, env) => new SiteRoom(state, env as Env),
  name: 'Launch',
  tab: 'Letter',
});
export const { box, roomWorld } = world;
export type RoomWorld = ReturnType<typeof roomWorld>;
