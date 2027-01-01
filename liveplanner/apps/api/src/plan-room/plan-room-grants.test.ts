import { describeRoomGrants } from '@liveworkspace/api-core/testing/room-grants-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import * as schema from '@liveplanner/api-schema';
import { setGrantVerifierForTests } from '../index-service';
import type { Env } from '../types';
import { PlanRoom } from './plan-room';

describeRoomGrants({
  cpu: { cpuBudgetMs, cpuNowMs },
  makeRoom: (state, env) => new PlanRoom(state, env as Env),
  admit: (room, ws, join) =>
    (room as PlanRoom).acceptSession(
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
  accountSessions: false,
  fullOnAdmit: false,
});
