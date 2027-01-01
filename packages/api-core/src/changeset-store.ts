// agent_changesets and agent_changeset_parts: one row per changeset, its element ops, inverse and result lines beside
// it, one row per part (each product's docs/specs/024-agents/blueprints/agent-changesets.md "Data and persistence").
// A product binds its database, the column and field naming its item, and whether a row keeps the agent's name.

type ChangesetPart = 'ops' | 'inverse' | 'results';

export type ChangesetCounts = { added: number; changed: number; removed: number };

/** Each element a changeset touched, as it found it and as it left it (CS17), and, when it reordered, the order it
 *  found the elements it kept in: what the merge on save compares a save's order against. */
export type ChangesetFingerprints = {
  before: Record<string, string>;
  after: Record<string, string>;
  beforeOrder?: string[];
};

/** One changeset, without the field naming its item. */
export type ChangesetFields = {
  id: string;
  tabId: string;
  rev: number;
  baseRev: number | null;
  authorId: string;
  authorName: string;
  authorColor: string;
  tokenId: string | null;
  summary: string | null;
  fingerprints: ChangesetFingerprints;
  counts: ChangesetCounts;
  createdTab: boolean;
  revertOf: string | null;
  createdAt: number;
};

type ChangesetRow = {
  id: string;
  tab_id: string;
  rev: number;
  base_rev: number | null;
  author_id: string;
  author_name: string;
  author_color: string;
  token_id: string | null;
  summary: string | null;
  fingerprints: string;
  added: number;
  changed: number;
  removed: number;
  created_tab: number;
  revert_of: string | null;
  created_at: number;
  agent_name?: string | null;
};

export type ChangesetStoreConfig<Env, R extends ChangesetFields> = {
  db: (env: Env) => D1Database;
  /** The column naming the item, and the record's field for it. */
  column: string;
  idKey: Exclude<keyof R, keyof ChangesetFields> & string;
  /** How many records one page of the merge read holds (the product's CHANGESET_MERGE_PAGE). */
  mergePage: number;
  /** Whether a row keeps the name an agent gave itself (`agent_name`, the record's `agentName`). */
  agentName?: boolean;
};

function parseFingerprints(json: string): ChangesetFingerprints {
  const parsed = JSON.parse(json) as Partial<ChangesetFingerprints> | null;
  return {
    before: parsed?.before ?? {},
    after: parsed?.after ?? {},
    ...(Array.isArray(parsed?.beforeOrder) ? { beforeOrder: parsed.beforeOrder } : {}),
  };
}

/** The product's changeset records: `R` is its record type and `Op` its element op. */
export function createChangesetStore<Env, R extends ChangesetFields, Op>(
  config: ChangesetStoreConfig<Env, R>,
) {
  const { db, column, idKey, mergePage } = config;
  const COLUMNS = `id, ${column}, tab_id, rev, base_rev, author_id, author_name, author_color, token_id,
  summary, fingerprints, added, changed, removed, created_tab, revert_of, created_at${config.agentName ? ', agent_name' : ''}`;
  const PREFIXED = COLUMNS.split(',')
    .map((c) => `c.${c.trim()}`)
    .join(', ');
  const PLACES = COLUMNS.split(',')
    .map(() => '?')
    .join(', ');

  function rowToRecord(row: ChangesetRow): R {
    const record: ChangesetFields = {
      id: row.id,
      tabId: row.tab_id,
      rev: row.rev,
      baseRev: row.base_rev,
      authorId: row.author_id,
      authorName: row.author_name,
      authorColor: row.author_color,
      tokenId: row.token_id,
      summary: row.summary,
      fingerprints: parseFingerprints(row.fingerprints),
      counts: { added: row.added, changed: row.changed, removed: row.removed },
      createdTab: row.created_tab === 1,
      revertOf: row.revert_of,
      createdAt: row.created_at,
    };
    return {
      ...record,
      [idKey]: (row as Record<string, unknown>)[column],
      ...(config.agentName ? { agentName: row.agent_name ?? null } : {}),
    } as unknown as R;
  }

  function insertChangesetStatement(env: Env, r: R): D1PreparedStatement {
    const { [idKey]: itemId, agentName } = r as unknown as Record<string, string | null>;
    return db(env)
      .prepare(`INSERT INTO agent_changesets (${COLUMNS}) VALUES (${PLACES})`)
      .bind(
        r.id,
        itemId,
        r.tabId,
        r.rev,
        r.baseRev,
        r.authorId,
        r.authorName,
        r.authorColor,
        r.tokenId,
        r.summary,
        JSON.stringify(r.fingerprints),
        r.counts.added,
        r.counts.changed,
        r.counts.removed,
        r.createdTab ? 1 : 0,
        r.revertOf,
        r.createdAt,
        ...(config.agentName ? [agentName] : []),
      );
  }

  function insertChangesetPartStatement(
    env: Env,
    changesetId: string,
    part: ChangesetPart,
    data: string,
  ): D1PreparedStatement {
    return db(env)
      .prepare('INSERT INTO agent_changeset_parts (changeset_id, part, data) VALUES (?, ?, ?)')
      .bind(changesetId, part, data);
  }

  // The revision of the tab's latest changeset: the relay's `prevRev` (CS21). Null when none.
  async function lastChangesetRev(env: Env, tabId: string): Promise<number | null> {
    const row = await db(env)
      .prepare('SELECT MAX(rev) AS rev FROM agent_changesets WHERE tab_id = ?')
      .bind(tabId)
      .first<{ rev: number | null }>();
    return row?.rev ?? null;
  }

  // One changeset of this item; null when the item holds no such record.
  async function getChangeset(env: Env, itemId: string, changesetId: string): Promise<R | null> {
    const row = await db(env)
      .prepare(`SELECT ${COLUMNS} FROM agent_changesets WHERE id = ? AND ${column} = ?`)
      .bind(changesetId, itemId)
      .first<ChangesetRow>();
    return row ? rowToRecord(row) : null;
  }

  async function getChangesetPart(
    env: Env,
    changesetId: string,
    part: ChangesetPart,
  ): Promise<string | null> {
    const row = await db(env)
      .prepare('SELECT data FROM agent_changeset_parts WHERE changeset_id = ? AND part = ?')
      .bind(changesetId, part)
      .first<{ data: string }>();
    return row?.data ?? null;
  }

  // An item's changesets, newest first (CS26).
  async function listChangesets(
    env: Env,
    itemId: string,
    opts: { tabId?: string; limit: number },
  ): Promise<R[]> {
    const byTab = opts.tabId !== undefined;
    const res = await db(env)
      .prepare(
        `SELECT ${COLUMNS} FROM agent_changesets
      WHERE ${column} = ?${byTab ? ' AND tab_id = ?' : ''}
      ORDER BY created_at DESC, rev DESC
      LIMIT ?`,
      )
      .bind(...(byTab ? [itemId, opts.tabId, opts.limit] : [itemId, opts.limit]))
      .all<ChangesetRow>();
    return (res.results ?? []).map(rowToRecord);
  }

  // The changesets a save must merge (docs/specs/024-agents/agent-changesets.md "The write path"
  // step 8): this tab's records after the revision the editor has seen, or, for a save without one,
  // those newer than `since`; ascending by revision, each with its element ops, in pages of
  // `mergePage` so a long-offline editor never holds them all at once (CS18). Keyed by tab,
  // not item: a tab linked into several items merges every one of its changesets.
  async function* changesetMergePages(
    env: Env,
    tabId: string,
    after: { afterRev: number } | { since: number },
  ): AsyncGenerator<{ record: R; ops: Op[] }[]> {
    let floor = 'afterRev' in after ? after.afterRev : -1;
    const since = 'since' in after ? after.since : null;
    for (;;) {
      const res = await db(env)
        .prepare(
          `SELECT ${PREFIXED}, p.data AS ops
         FROM agent_changesets c
         JOIN agent_changeset_parts p ON p.changeset_id = c.id AND p.part = 'ops'
        WHERE c.tab_id = ? AND c.rev > ?${since === null ? '' : ' AND c.created_at > ?'}
        ORDER BY c.rev
        LIMIT ?`,
        )
        .bind(...(since === null ? [tabId, floor, mergePage] : [tabId, floor, since, mergePage]))
        .all<ChangesetRow & { ops: string }>();
      const rows = res.results ?? [];
      if (rows.length === 0) return;
      yield rows.map((row) => ({
        record: rowToRecord(row),
        ops: JSON.parse(row.ops) as Op[],
      }));
      if (rows.length < mergePage) return;
      floor = rows[rows.length - 1]!.rev;
    }
  }

  // The daily retention sweep (CS28): records older than the cutoff; their parts follow by cascade.
  async function deleteOldChangesets(env: Env, cutoff: number): Promise<number> {
    const res = await db(env)
      .prepare('DELETE FROM agent_changesets WHERE created_at < ?')
      .bind(cutoff)
      .run();
    return res.meta.changes ?? 0;
  }

  return {
    insertChangesetStatement,
    insertChangesetPartStatement,
    lastChangesetRev,
    getChangeset,
    getChangesetPart,
    listChangesets,
    changesetMergePages,
    deleteOldChangesets,
  };
}
