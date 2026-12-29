// A Worker for automations.workerd.test.ts: a site's real room (SiteRoom, its real schema, routes and
// Automations engine) on workerd's own Durable Object SQLite, the runtime it ships on. The tests drive it as the api
// Worker does (`route`, with the identity and the index's grant the Worker would have settled) and through the
// platform's test doors (@liveworkspace/automations/testing/worker: the alarm's share at a chosen time, a read of the
// room's tables, an Incoming Webhook call). Nothing here is deployed: wrangler.toml beside it has no route.
import {
  answerTestAsk,
  serveTestRoom,
  type TestAsk,
} from '@liveworkspace/automations/testing/worker';
import { SiteRoom } from '../../src/site-room/site-room';
import type { RouteIdentity } from '../../src/site-room/site-route';

type Env = { SITE_ROOM: DurableObjectNamespace<TestRoom> };

export class TestRoom extends SiteRoom {
  // One ask of the site named `siteId`.
  async ask(siteId: string, path: string, ask: TestAsk): Promise<unknown> {
    this.bindSite(siteId);
    return answerTestAsk(
      {
        route: (request, identity) => this.route(siteId, request, identity as RouteIdentity),
        engine: this.automations,
        sql: this.state.storage.sql,
        hook: (ruleId, call) => this.incomingHook(siteId, ruleId, call),
      },
      path,
      ask,
    );
  }
}

// The stub's RPC types wrap every answer for the wire; the shape here is the class's own.
type Remote = { ask: TestRoom['ask'] };

const handler = {
  fetch(request: Request, env: Env): Promise<Response> {
    return serveTestRoom(request, (name, path, ask) =>
      (env.SITE_ROOM.get(env.SITE_ROOM.idFromName(name)) as unknown as Remote).ask(name, path, ask),
    );
  },
};

export default handler;
