import { describeRoomGrants } from '@liveworkspace/api-core/testing/room-grants-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import * as schema from '@livediagram/api-schema';
import { setGrantVerifierForTests } from '../index-service';
import type { Env } from '../types';
import { DocumentRoom } from './document-room';

describeRoomGrants({
  cpu: { cpuBudgetMs, cpuNowMs },
  makeRoom: (state, env) => new DocumentRoom(state, env as Env),
  admit: (room, ws, join) =>
    (room as DocumentRoom).acceptSession(
      ws,
      join.role ?? 'edit',
      false,
      join.tab ?? null,
      join.code ?? null,
      null,
      null,
      null,
      null,
      'P',
      join.expMs,
    ),
  setGrantVerifierForTests,
  schema,
  accountSessions: true,
  fullOnAdmit: false,
});
