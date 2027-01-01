// What the site asks the index to tell it of (liveworkspace/docs/specs/004-index/site-sources.md "Word of a change"):
// the items its published pages show, for the authors of its rules that hear a change to them. The whole set is pushed
// when it differs from the last one the index took, on the room's alarm, after a rule or the content changed; a site
// with no such rule asks for nothing and reads nothing. And what the room does when it is told.

import { CHANGES_WAITING, CONNECTED_CHANGED, SOURCE_EDITED } from '@livesites/design/automations';
import { hearsEvent, queueEvent } from '@liveworkspace/automations/room';
import { SITE_SOURCES_MAX, type ShownChange, type SiteSource } from '@liveworkspace/index-client';
import { indexAppClient } from '../../index-service';
import { ensurePublishSchema, metaGet, metaSet } from '../../publish/publish-schema';
import { RuleSite } from '../../publish/rule-publish';
import { EDITS, SOURCES_EDITED, WAITING_SINCE } from '../../publish/run-publish';
import { savedSiteRefs } from '../../publish/site-refs';
import type { SiteEnv } from '../../types';
import { ensureSchema } from '../site-room-content';
import type { SiteRoom } from '../site-room';

export const SITE_SOURCES_KEY = 'site-sources';
const RETRY_MS = 60_000;

type Kept = { pushed: string; owed: boolean };
const NONE = '[]';

/** The watches the site's rules want now. */
export async function wantedSources(room: SiteRoom, env: SiteEnv): Promise<SiteSource[]> {
  const rules = room.automations.store
    .enabled()
    .filter((r) => r.trigger.kind === CONNECTED_CHANGED || r.trigger.kind === CHANGES_WAITING);
  if (rules.length === 0 || !room.siteId) return [];
  const { sources } = await savedSiteRefs(env.SITE_DB, room.siteId);
  const wanted = new Map<string, SiteSource>();
  for (const rule of rules) {
    const author = rule.edited.by.id;
    // Only an account reads as itself; a closed one is nobody.
    if (!author.startsWith('user_')) continue;
    const one = rule.trigger['source'];
    for (const source of typeof one === 'string' ? [one] : sources.keys())
      if (sources.has(source)) wanted.set(`${source} ${author}`, { source, author });
  }
  return [...wanted.values()]
    .sort((a, b) => (`${a.source} ${a.author}` < `${b.source} ${b.author}` ? -1 : 1))
    .slice(0, SITE_SOURCES_MAX);
}

export class SiteSources {
  /** When the set is next compared with what the index holds; null while nothing may have changed. */
  at: number | null = null;
  private kept: Kept = { pushed: NONE, owed: false };
  private readonly room: SiteRoom;

  constructor(room: SiteRoom) {
    this.room = room;
  }

  restore(stored: Kept | undefined): void {
    if (stored) this.kept = stored;
    if (this.kept.owed) this.at = Date.now();
  }

  private get matters(): boolean {
    return (
      this.kept.pushed !== NONE ||
      this.room.automations.kinds.has(SOURCE_EDITED) ||
      this.room.automations.store.enabled().some((r) => r.trigger.kind === CHANGES_WAITING)
    );
  }

  /** A rule or the content was written: compared on the next alarm. Kept, so a restart before it still looks. */
  owe(): void {
    if (this.at !== null || !this.room.schemaReady || !this.matters) return;
    this.at = Date.now();
    this.keep({ ...this.kept, owed: true });
    this.room.armAlarm();
  }

  private keep(next: Kept): void {
    this.kept = next;
    void this.room.state.storage.put(SITE_SOURCES_KEY, next);
  }

  async sync(now: number): Promise<void> {
    const env = this.room.roomEnv;
    const { siteId } = this.room;
    this.at = null;
    if (!env || !siteId || !this.room.schemaReady) return;
    try {
      const wanted = await wantedSources(this.room, env);
      const pushed = JSON.stringify(wanted);
      if (pushed !== this.kept.pushed) {
        const client = indexAppClient(env);
        if (client) await client.putSiteSources(siteId, wanted);
        console.info('[automations] sources asked for', { siteId, sources: wanted.length });
      }
      this.keep({ pushed, owed: false });
    } catch (error) {
      console.warn('[automations] sources not asked for', { siteId, error: String(error) });
      this.at = now + RETRY_MS;
    }
  }

  forget(): void {
    this.at = null;
    this.kept = { pushed: NONE, owed: false };
  }
}

/** Something the site shows changed (the index's notice): the rules that hear it start, or start again, their five
 *  quiet minutes, and what waits to be published counts from now if nothing waited. */
export async function shownChanged(
  room: SiteRoom,
  siteId: string,
  change: ShownChange,
): Promise<void> {
  room.bindSite(siteId);
  if (!room.storedSchema()) return;
  ensureSchema(room);
  const env = room.requireEnv();
  const { sources } = await savedSiteRefs(env.SITE_DB, siteId);
  let name = sources.get(change.source);
  // No longer shown: the next look takes the watch back.
  if (name === undefined) return room.sources.owe();
  await ensurePublishSchema(env.SITE_DB);
  const counts = JSON.parse((await metaGet(env.SITE_DB, EDITS)) ?? '{}') as Record<string, number>;
  const edits = (counts[change.source] ?? 0) + 1;
  await metaSet(env.SITE_DB, EDITS, JSON.stringify({ ...counts, [change.source]: edits }));
  await metaSet(env.SITE_DB, SOURCES_EDITED, '1');
  if ((await metaGet(env.SITE_DB, WAITING_SINCE)) === null)
    await metaSet(env.SITE_DB, WAITING_SINCE, String(Date.now()));
  if (!hearsEvent(env, SOURCE_EDITED)) return;
  // Said only when a rule could publish it: whoever put it there may be showing something they can't open.
  if (name && !(await new RuleSite(env, siteId, null).mayName(change.source))) name = '';
  queueEvent(env, {
    id: `shown:${crypto.randomUUID()}`,
    kind: SOURCE_EDITED,
    at: Date.now(),
    data: { 'source.id': change.source, 'source.name': name, 'source.edits': edits },
    ...(change.chain ? { cross: change.chain } : {}),
  });
}

/** The site's content was saved: what waits to be published counts from the first save after the last publish. One
 *  statement, and none for a site that never published. */
export function noteWaiting(room: SiteRoom): void {
  const { sql } = room.state.storage;
  const made = sql
    .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'publish_meta'")
    .toArray();
  if (made.length === 0) return;
  sql.exec(
    `INSERT OR IGNORE INTO publish_meta (key, value)
     SELECT '${WAITING_SINCE}', CAST(s.saved_at AS TEXT) FROM site s
      WHERE s.saved_at > COALESCE((SELECT MAX(at) FROM publish_builds), s.saved_at)`,
  );
}
