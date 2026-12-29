'use client';

// Which Audit Log rows' names open their file (liveworkspace/docs/specs/004-index/team-audit-log.md "A file's name
// opens the file"): the loaded rows' documents, looked up ITEM_LOOKUP_IDS_MAX at a time (one call for a page of 50),
// never one read a row. The lookup answers only what the reader could open themselves, so a row never gives access.

import { useEffect, useRef, useState } from 'react';
import {
  ITEM_LOOKUP_IDS_MAX,
  type IndexClient,
  type Item,
  type TeamAuditEvent,
} from '@liveworkspace/index-client';
import { auditFileId } from './rows';

/** Each document asked about, by id: the item the reader can open, or null when the lookup left it out (deleted for
 *  good, or out of their reach). An id not in the map has no answer yet, or its lookup failed. */
export type AuditFiles = ReadonlyMap<string, Item | null>;

export function useAuditFiles(client: IndexClient, events: readonly TeamAuditEvent[]): AuditFiles {
  const [files, setFiles] = useState<{ client: IndexClient; byId: AuditFiles }>(() => ({
    client,
    byId: new Map(),
  }));
  // Ids asked about (or being asked) with this client, kept across filters and pages, so each is asked once.
  const asked = useRef<{ client: IndexClient; ids: Set<string> }>({ client, ids: new Set() });
  useEffect(() => {
    if (asked.current.client !== client) asked.current = { client, ids: new Set() };
    const ids = asked.current.ids;
    const fresh = [
      ...new Set(
        events.flatMap((event) => {
          const id = auditFileId(event);
          return id && !ids.has(id) ? [id] : [];
        }),
      ),
    ];
    for (let i = 0; i < fresh.length; i += ITEM_LOOKUP_IDS_MAX) {
      const batch = fresh.slice(i, i + ITEM_LOOKUP_IDS_MAX);
      for (const id of batch) ids.add(id);
      client.lookupItems(batch).then(
        ({ items }) => {
          const found = new Map(items.map((item) => [item.id, item] as const));
          setFiles((was) => {
            const byId = new Map(was.client === client ? was.byId : []);
            for (const id of batch) byId.set(id, found.get(id) ?? null);
            return { client, byId };
          });
        },
        // A failed lookup keeps its names plain, and asks again when the next rows arrive.
        () => {
          if (asked.current.ids === ids) for (const id of batch) ids.delete(id);
        },
      );
    }
  }, [client, events]);
  return files.client === client ? files.byId : EMPTY;
}

const EMPTY: AuditFiles = new Map();
