import { describeRoomGrants } from '@liveworkspace/api-core/testing/room-grants-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import * as schema from '@livesites/api-schema';
import { setGrantVerifierForTests } from '../index-service';
import type { Env } from '../types';
import { SiteRoom } from './site-room';

describeRoomGrants({
  cpu: { cpuBudgetMs, cpuNowMs },
  makeRoom: (state, env) => new SiteRoom(state, env as Env),
  admit: (room, ws, join) =>
    (room as SiteRoom).acceptSession(
      ws,
      join.role ?? 'edit',
      join.tab ?? null,
      join.code ?? null,
      null,
      null,
      null,
      'P',
      join.expMs,
    ),
  setGrantVerifierForTests,
  schema,
  accountSessions: true,
  fullOnAdmit: true,
});
