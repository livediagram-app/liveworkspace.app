// Element links written before the item was renamed (docs/specs/006-design/design.md)
// read `{ kind: 'diagram', diagramId, name }`. Stored rows are migrated in D1; this upgrades the
// copies that can still arrive from elsewhere: exported files, offline items, old clients.
// A link is told apart from a tab (whose kind 'diagram' is the tab kind) by its `diagramId`.
import type { ItemLink } from './element-union';

export type LinkMigration = {
  upgradeLegacyLinks: <T>(value: T) => T;
  downgradeLinks: <T>(value: T) => T;
};

/** The two ways between the old link and the product's own `{ kind, [idKey] }`. */
export function createLinkMigration(kind: ItemLink['kind'], idKey: string): LinkMigration {
  // Also heals the half-renamed form {kind:'diagram', [idKey]} that a key-only rename leaves.
  function legacyLinkTarget(value: Record<string, unknown>): string | null {
    if (value.kind !== 'diagram') return null;
    if (typeof value.diagramId === 'string') return value.diagramId;
    const id = value[idKey];
    return typeof id === 'string' ? id : null;
  }

  function upgradeLegacyLinks<T>(value: T): T {
    if (Array.isArray(value)) {
      let changed = false;
      const items: readonly unknown[] = value;
      const next = items.map((item) => {
        const upgraded = upgradeLegacyLinks(item);
        if (upgraded !== item) changed = true;
        return upgraded;
      });
      return (changed ? next : value) as T;
    }
    if (value === null || typeof value !== 'object') return value;
    const record = value as Record<string, unknown>;
    const target = legacyLinkTarget(record);
    if (target !== null) {
      const { diagramId: _old, [idKey]: _new, kind: _kind, ...rest } = record;
      return { kind, [idKey]: target, ...rest } as T;
    }
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(record)) {
      const upgraded = upgradeLegacyLinks(item);
      if (upgraded !== item) changed = true;
      next[key] = upgraded;
    }
    return (changed ? next : value) as T;
  }

  // The reverse, for a client that still speaks the old names (the deprecated api alias): the product's
  // link {kind, [idKey]} becomes {kind: "diagram", diagramId}.
  function downgradeLinks<T>(value: T): T {
    if (Array.isArray(value)) {
      const items: readonly unknown[] = value;
      return items.map((item) => downgradeLinks(item)) as T;
    }
    if (value === null || typeof value !== 'object') return value;
    const record = value as Record<string, unknown>;
    if (record.kind === kind && typeof record[idKey] === 'string') {
      const { [idKey]: id, kind: _kind, ...rest } = record;
      return { kind: 'diagram', diagramId: id, ...rest } as T;
    }
    return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, downgradeLinks(v)])) as T;
  }

  return { upgradeLegacyLinks, downgradeLinks };
}
