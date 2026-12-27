// A tab-scoped session's ops in the room (docs/specs/013-workspace/tab-scoped-share-links.md "Structure"): each keeps
// its tab's structure or is dropped (room-structure-gate.ts). An op the gate can answer alone relays at once; one that
// needs the stored tab waits for it, and every later op from a scoped session queues behind it, so a scoped
// session's ops still reach everyone in the order it sent them.
import { structureAgainst, structureFirst } from './room-structure-gate';
import type { StructuredTab } from './tab-structure';
import { getTab, getTabRev } from './db';
import type { PlanEnv } from './types';
import { tabImageIds } from './tab-image-ids';

type StoredTabReader = (projectId: string, tabId: string) => Promise<StructuredTab | null>;

// Whether `ids`, named by an op of a session scoped to `scope`, holds a picture beyond that tab
// (docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures"; plan-room-doors.ts namesForeignPicture).
type ForeignPictureCheck = (
  projectId: string,
  scope: string,
  ids: readonly string[],
) => Promise<boolean>;

// The ops that can place a picture on a tab: an element's, a whole tab's, and a tab-meta patch (a form's cover and
// Picture blocks). Any `imageId` they hold counts: over-reading only asks about more ids.
const PICTURE_OP_KINDS = new Set(['el', 'tab', 'tab-meta']);

function picturesOf(op: unknown): string[] {
  const kind = (op as { kind?: unknown } | null)?.kind;
  return typeof kind === 'string' && PICTURE_OP_KINDS.has(kind) ? [...tabImageIds(op)] : [];
}

export class RoomScopedStructure {
  private chain: Promise<void> = Promise.resolve();
  private waiting = 0;

  private readonly readStored: StoredTabReader;
  private readonly namesForeign: ForeignPictureCheck | null;

  constructor(readStored: StoredTabReader, namesForeign: ForeignPictureCheck | null = null) {
    this.readStored = readStored;
    this.namesForeign = namesForeign;
  }

  /**
   * Runs `relay` for an op that keeps its tab's structure and names no picture beyond it, now or once its checks
   * land; drops any other. `structure: false` checks the pictures alone (a Participant's op, held to its own rule), and
   * `refused` hears of one dropped for its picture (that Participant's save waits for an answer).
   */
  admit(
    op: unknown,
    scope: string,
    projectId: string | null,
    relay: () => void,
    opts: { structure?: boolean; refused?: () => void } = {},
  ): void {
    const verdict = opts.structure === false ? 'relay' : structureFirst(op, scope);
    if (verdict === 'drop') return dropped(op);
    const pictures = this.namesForeign && projectId !== null ? picturesOf(op) : [];
    if (verdict === 'relay' && pictures.length === 0 && this.waiting === 0) return relay();
    this.waiting += 1;
    this.chain = this.chain
      .then(async () => {
        if (verdict === 'stored') {
          const stored = projectId === null ? null : await this.readStored(projectId, scope);
          if (!structureAgainst(op, stored, scope)) return dropped(op);
        }
        if (pictures.length > 0 && (await this.namesForeign!(projectId!, scope, pictures))) {
          dropped(op, 'picture');
          return opts.refused?.();
        }
        relay();
      })
      .catch((err: unknown) => {
        // A failed read relays nothing: the op is refused rather than let through unchecked.
        console.warn('[room] scoped.structure.failed', { error: String(err) });
      })
      .finally(() => {
        this.waiting -= 1;
      });
  }

  /** Resolves once every queued op has been relayed or dropped (tests). */
  settled(): Promise<void> {
    return this.chain;
  }
}

// How many scoped tabs' stored structure one room keeps parsed: a room's scoped sessions are usually on one tab.
const SCOPED_TABS_CACHED = 4;

/**
 * The stored tab as the check reads it, parsed again only when its revision has moved on: a scoped Editor's drags
 * cost one revision read each, not a parse of the whole tab.
 */
export function cachedStoredTab(env: PlanEnv | undefined): StoredTabReader {
  const cache = new Map<string, { rev: number; tab: StructuredTab }>();
  return async (projectId, tabId) => {
    if (!env) return null;
    const rev = await getTabRev(env, projectId, tabId);
    if (rev === null) return null;
    const key = `${projectId}\u0000${tabId}`;
    const hit = cache.get(key);
    if (hit && hit.rev === rev) return hit.tab;
    const tab = await getTab(env, projectId, tabId);
    if (!tab) return null;
    const slim: StructuredTab = {
      name: tab.name,
      targetName: (tab as { targetName?: unknown }).targetName,
      elements: tab.elements,
      form: tab.form,
    };
    cache.delete(key);
    cache.set(key, { rev: tab.rev ?? rev, tab: slim });
    while (cache.size > SCOPED_TABS_CACHED) cache.delete(cache.keys().next().value!);
    return slim;
  };
}

function dropped(op: unknown, why: 'structure' | 'picture' = 'structure'): void {
  console.info(`[room] scoped.${why}.dropped`, {
    kind: (op as { kind?: unknown } | null)?.kind,
  });
}
