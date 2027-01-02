// The space's Durable Object (liveworkspace/docs/specs/005-drive/drive.md "The service"): one SQLite-backed `DriveMirror` per
// connected space, by `idFromName(mirrorObjectName(spaceId))`. A thin shell: it wires its storage, its alarm and the
// Worker's configuration into the Mirror (mirror.ts) and exposes its calls over RPC, each naming the space's key.

import { DurableObject } from 'cloudflare:workers';
import type { DriveStoppedReason } from '@liveworkspace/drive';
import { createAppDoors } from '../app-doors';
import { createIndexApi } from '../index-api';
import { environmentOf, googleConfig, publicOrigin, type Env } from '../env';
import { createUploadedFiles } from '../uploaded-files';
import { workerRasterise } from '../thumbnail';
import type { OpenTarget } from '../open';
import { Mirror, type SignalChange, type SpaceAdmin } from './mirror';
import { MirrorStore } from './store';

export class DriveMirror extends DurableObject<Env> {
  private readonly mirror: Mirror;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.mirror = new Mirror({
      store: new MirrorStore(ctx.storage.sql),
      scheduler: {
        getAlarm: () => ctx.storage.getAlarm(),
        setAlarm: (at) => ctx.storage.setAlarm(at),
        deleteAlarm: () => ctx.storage.deleteAlarm(),
      },
      google: googleConfig(env),
      tokenKey: env.DRIVE_TOKEN_KEY ?? '',
      origin: publicOrigin(env),
      environment: environmentOf(env),
      index: createIndexApi(env),
      doors: createAppDoors(env),
      files: createUploadedFiles(env),
      rasterise: workerRasterise,
      now: () => Date.now(),
    });
  }

  // Not `connect`: that name is the Durable Object's own (TCP sockets).
  connectGoogle(
    key: string,
    admin: SpaceAdmin,
    code: string,
    redirectUri: string,
    folderName: string,
  ) {
    return this.mirror.connect(key, admin, code, redirectUri, folderName);
  }

  takenBy(key: string, adminId: string) {
    return this.mirror.takenBy(key, adminId);
  }

  summary(key: string, viewerId: string, included: boolean | null) {
    return this.mirror.summary(key, viewerId, included);
  }

  memberSummary(key: string, viewerId: string, included: boolean | null) {
    return this.mirror.memberSummary(key, viewerId, included);
  }

  rename(key: string, actorId: string, folderName: string) {
    return this.mirror.rename(key, actorId, folderName);
  }

  pause(key: string, actorId: string, paused: boolean) {
    return this.mirror.pause(key, actorId, paused);
  }

  disconnect(key: string, actorId: string) {
    return this.mirror.disconnect(key, actorId);
  }

  leaving(
    key: string,
    personId: string,
    reason: DriveStoppedReason,
    actorId: string,
    leaving: string | null,
  ) {
    return this.mirror.leaving(key, personId, reason, actorId, leaving);
  }

  signal(key: string, change?: SignalChange) {
    return this.mirror.signal(key, change);
  }

  check(key: string) {
    return this.mirror.check(key);
  }

  sync(key: string, viewerId: string, runs: boolean) {
    return this.mirror.sync(key, viewerId, runs);
  }

  open(key: string, personId: string, target: OpenTarget) {
    return this.mirror.open(key, personId, target);
  }

  importFile(key: string, personId: string, target: OpenTarget) {
    return this.mirror.importFile(key, personId, target);
  }

  override async alarm(): Promise<void> {
    await this.mirror.alarm();
  }
}
