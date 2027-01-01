// What a rule may read of the site's connected content (docs/specs/050-connected-content/connected-content.md "What a
// rule may publish"; blueprint reads-and-publish.md "Publishing"). A rule acts as its author with nobody looking, so a
// source someone else put on the site must be live already, or one they can open themselves now. This stands between
// the author's reader and everything a rule reads, so what waits, the problems, a test and the publish all agree, and
// a source it refuses is never read as the author.
import {
  ReadFailure,
  type ConnectedContent,
  type ConnectedReader,
} from '@liveworkspace/connected-content';
import { isConnected, type SectionSource, type Site } from '@livesites/design/site';
import { sourceKey } from './source-key';

/** Only an account can be asked for: never a guest, a closed account or nobody. */
export const isAccount = (id: string | null | undefined): id is string =>
  typeof id === 'string' && id.startsWith('user_');

/** The connected sources a build shows, by key, each with the articles it published. */
export type ShownSources = Record<string, string[]>;

const articleIds = (content: ConnectedContent | undefined): string[] =>
  content?.kind === 'articles' ? content.articles.map((a) => a.id) : [];

/** What a build of `site` shows, from what it was built with, for its manifest. */
export function shownSources(
  site: Site,
  content: Readonly<Record<string, ConnectedContent>>,
): ShownSources {
  const shown: ShownSources = {};
  for (const s of site.sections)
    if (isConnected(s) && content[s.id]) {
      const key = sourceKey(s.source);
      shown[key] = [...new Set([...(shown[key] ?? []), ...articleIds(content[s.id])])];
    }
  return shown;
}

/** A source a rule may not read. It never says which item: whoever hears of it may not know. */
export class SourceRefused extends ReadFailure {
  /** `new`: not live, and nobody who can open it put it there. `unchecked`: nobody could say. */
  readonly why: 'new' | 'unchecked';
  constructor(why: 'new' | 'unchecked') {
    super(why === 'new' ? 'no_access' : 'unavailable', 'This source was not read.');
    this.why = why;
  }
}

export type SourceCheck = {
  author: string;
  reader: ConnectedReader;
  /** What the live build shows; empty with nothing live. */
  live: ShownSources;
  /** Whom each source is held to (source-people.ts). */
  people: ReadonlyMap<string, readonly string[]>;
  /** Another person's reader of the site's sources, asked of the index as them. Null when it can't be asked. */
  readerOf: (person: string) => ConnectedReader | null;
  /** Whether a person can open an item now; `unknown` when nobody could say. */
  opens: (person: string, item: string) => Promise<'yes' | 'no' | 'unknown'>;
};

type Source = SectionSource & Parameters<ConnectedReader['read']>[0];
const isFolder = (s: Source): boolean => s.kind === 'articles' && s.folder === true;

export function checkedReader(check: SourceCheck): ConnectedReader {
  const { author, reader, live, people } = check;

  /** Everyone the source is held to, or a refusal when one of them can be nobody. */
  const heldTo = (key: string): readonly string[] => {
    const all = people.get(key) ?? [];
    if (all.length === 0 || !all.every(isAccount)) throw new SourceRefused('new');
    return all;
  };

  const readAs = async (person: string, source: Source): Promise<ConnectedContent> => {
    const theirs = check.readerOf(person);
    if (!theirs) throw new SourceRefused('unchecked');
    try {
      return await theirs.read(source);
    } catch (err) {
      const unsure = !(err instanceof ReadFailure) || err.code === 'unavailable';
      throw new SourceRefused(unsure ? 'unchecked' : 'new');
    }
  };

  /** As everyone but the author it is held to, before the author reads it. */
  const readByOthers = async (key: string, source: Source): Promise<ConnectedContent[]> => {
    const all = heldTo(key);
    // A published form reads by its code alone, so its plan is asked for.
    if (source.kind === 'form')
      for (const person of all) {
        const opens = await check.opens(person, source.itemId);
        if (opens !== 'yes') throw new SourceRefused(opens === 'no' ? 'new' : 'unchecked');
      }
    return Promise.all(all.filter((p) => p !== author).map((p) => readAs(p, source)));
  };

  async function readFolder(key: string, source: Source): Promise<ConnectedContent> {
    const known = Object.hasOwn(live, key) ? live[key]! : null;
    const before = known ? null : await readByOthers(key, source);
    const content = await reader.read(source);
    const fresh = articleIds(content).filter((id) => !known?.includes(id));
    if (known && fresh.length === 0) return content;
    for (const theirs of before ?? (await readByOthers(key, source))) {
      const open = new Set(articleIds(theirs));
      if (!fresh.every((id) => open.has(id))) throw new SourceRefused('new');
    }
    return content;
  }

  async function readItem(key: string, source: Source): Promise<ConnectedContent> {
    if (Object.hasOwn(live, key)) return reader.read(source);
    // Twice at most: an edit can land between two people's reads of the same thing.
    for (let attempt = 1; ; attempt += 1) {
      const others = await readByOthers(key, source);
      const content = await reader.read(source);
      if (others.every((theirs) => theirs.version === content.version)) return content;
      if (attempt === 2) throw new SourceRefused('new');
    }
  }

  return {
    ...reader,
    // `readConnected` hands over the section's whole link, which is what the check goes by.
    read: (asked) => {
      const source = asked as Source;
      const key = sourceKey(source);
      return isFolder(source) ? readFolder(key, source) : readItem(key, source);
    },
  };
}

/** Whether a rule may say an item's name: every section showing it is live, or everyone who put it there can open it
 *  now. A folder is no item the index opens, so its name waits for its first publish. */
export async function mayName(
  site: Site,
  itemId: string,
  check: Pick<SourceCheck, 'live' | 'people' | 'opens'>,
): Promise<boolean> {
  const keys = site.sections.flatMap((s) =>
    isConnected(s) && s.source.itemId === itemId ? [sourceKey(s.source)] : [],
  );
  for (const key of new Set(keys)) {
    if (Object.hasOwn(check.live, key)) continue;
    const held = check.people.get(key) ?? [];
    if (held.length === 0 || !held.every(isAccount)) return false;
    const opened = await Promise.all(held.map((p) => check.opens(p, itemId)));
    if (!opened.every((o) => o === 'yes')) return false;
  }
  return true;
}
