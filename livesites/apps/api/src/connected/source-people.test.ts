// Who put each connected source on a site (docs/specs/050-connected-content/blueprints/reads-and-publish.md
// "Publishing"): every way in records the person the server settled for it, whatever the content says of itself, a save
// that changes no source writes nothing, and what is kept goes in time and with a closed account.
import { diffToElementOps } from '@livesites/design';
import { elementsDigest } from '@liveworkspace/api-schema/tab-delta';
import type { Site } from '@livesites/design/site';
import type { ExportQuery } from '@liveworkspace/index-app';
import type { ItemRule } from '@liveworkspace/automations/item';
import { describe, expect, it } from 'vitest';
import { diagram, journal, world, type World } from '../publish/test-sources-world';
import { templateSiteFile } from '../routes/internal-template';
import { kitSnapshots } from '../site-room/automations/kit-snapshots';
import {
  ANA,
  BEN,
  DOC,
  roomWorld,
  type RoomWorld,
} from '../site-room/automations/test-automation-world';
import { readSiteFile } from '../site-room/site-file';
import { sourceKey, sourceKeysOf } from './source-key';
import {
  dropOldSourcePeople,
  newNotedSources,
  noteLiveSources,
  SOURCE_KEPT_MS,
  SOURCE_TRACES_MAX,
} from './source-people';

const FILE = { format: 'file', ifVersion: null, tabId: null, code: null } as unknown as ExportQuery;
const ben = { id: BEN };
const peopleOf = (w: Pick<RoomWorld, 'rows'>) =>
  w
    .rows('SELECT source, person, here FROM source_people ORDER BY source, person')
    .map((r) => [
      (JSON.parse(String(r['source'])) as { itemId: string }).itemId,
      r['person'],
      r['here'],
    ]);
const claim = { person: ANA, by: ANA, putBy: ANA, chosenBy: ANA };

async function fileOf(w: World): Promise<string> {
  const file = await w.room.exportFile(DOC, FILE);
  if (file.status !== 'ok') throw new Error(file.status);
  return typeof file.body === 'string' ? file.body : new TextDecoder().decode(file.body);
}

describe('a source’s identity', () => {
  it('is everything that says what is shown, in any order, and not its words', () => {
    const one = diagram('d1');
    expect(sourceKey({ ...one, name: 'Other' })).toBe(sourceKey(one));
    expect(sourceKey(Object.fromEntries(Object.entries(one).reverse()) as typeof one)).toBe(
      sourceKey(one),
    );
    const others = [
      diagram('d2'),
      diagram('d1', ['u']),
      { ...one, show: 'zoom' },
      journal,
      { ...journal, count: 9 },
      { ...journal, folder: undefined },
    ] as (typeof one)[];
    expect(new Set([one, ...others].map(sourceKey)).size).toBe(others.length + 1);
  });

  it('is read as the site’s parser reads it, and nothing malformed throws', () => {
    const section = { id: 's', kind: 'diagram', source: { ...diagram('d1'), evil: 1 } };
    expect([...sourceKeysOf({ sections: [section] })]).toEqual([sourceKey(diagram('d1'))]);
    for (const bad of [
      null,
      1,
      {},
      { sections: 1 },
      { sections: [null, {}, { kind: 'hero', source: {} }, { kind: 'diagram', source: 1 }] },
    ])
      expect(sourceKeysOf(bad).size).toBe(0);
  });
});

describe('each way in records who wrote it, not who it says', () => {
  it('an editor’s save, and its delta', async () => {
    const w = await world();
    await w.connect(diagram('d1'), ben, 'c1', claim);
    expect(peopleOf(w)).toEqual([['d1', BEN, 1]]);
    const { site, rev } = w.stored();
    site.sections.at(-1)!.source = { ...diagram('d2'), ...claim } as never;
    const res = await w.send(
      'POST',
      `/api/sites/${DOC}/tabs/t1/delta`,
      {
        baseRev: rev,
        ops: diffToElementOps([], []),
        digest: await elementsDigest([]),
        tab: { id: 't1', name: 'Site', site },
      },
      ben,
    );
    expect(res.status, await res.clone().text()).toBe(200);
    expect(peopleOf(w)).toEqual([
      ['d1', BEN, 0],
      ['d2', BEN, 1],
    ]);
  });

  it('an agent’s change, by its token’s person', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    const source = { itemId: 'd2', name: 'N', tabs: ['t'] };
    const res = await w.send(
      'POST',
      `/api/sites/${DOC}/tabs/t1/site`,
      { changes: [{ op: 'connect', section: 'c1', source }] },
      { id: BEN, token: { name: ANA } },
    );
    expect(res.status, await res.clone().text()).toBe(200);
    expect(peopleOf(w)).toContainEqual(['d2', BEN, 1]);
  });

  it('a create, a copy by whoever copies, an import and a template by their owner', async () => {
    const w = await world();
    await w.connect(diagram('d1'), {}, 'c1', claim);
    const { site } = w.stored();

    const made = roomWorld();
    await made.create([{ id: 't1', name: 'Site', elements: [], site }]);
    expect(peopleOf(made)).toEqual([['d1', ANA, 1]]);

    for (const [by, held] of [
      [BEN, BEN],
      [null, ''],
    ] as const) {
      const source = await w.room.exportCopy(DOC, null, { by, code: null } as never);
      const copy = roomWorld({}, 'copy');
      await copy.room.importCopy('copy', source!.copy);
      expect(peopleOf(copy)).toEqual([['d1', held, 1]]);
    }

    const text = JSON.stringify({ ...(JSON.parse(await fileOf(w)) as object), by: ANA });
    const plan = templateSiteFile('saas', 'Harbour', {});
    for (const file of [text, plan!]) {
      const read = readSiteFile(file);
      if (!read.ok) throw new Error(read.failure);
      read.content.copy.by = ANA;
      if (file === plan) {
        const tab = JSON.parse(read.content.copy.tabs[0]!.data) as { site: Site };
        tab.site.sections.push(site.sections.at(-1)!);
        read.content.copy.tabs[0]!.data = JSON.stringify(tab);
      }
      const landed = roomWorld({}, 'landed');
      await landed.room.importFile('landed', { ...read.content, name: 'In', ownerId: BEN });
      expect(peopleOf(landed)).toEqual([['d1', BEN, 1]]);
    }
  });

  it('a snapshot put back by a person, and by a rule as nobody', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    const taken = await w.send('POST', `/api/sites/${DOC}/snapshots`, { name: 'Then' });
    expect(taken.status).toBe(201);
    const id = String(w.rows('SELECT id FROM snapshots')[0]!['id']);
    // Still there: its first person stays, whoever puts it back.
    const revert = (who: object) =>
      w.send('POST', `/api/sites/${DOC}/snapshots/${id}/revert`, {}, who);
    expect((await revert(ben)).status).toBe(200);
    expect(peopleOf(w)).toEqual([['d1', ANA, 1]]);
    // Gone since: held to both.
    await w.save((s) => void s.sections.pop());
    expect((await revert(ben)).status).toBe(200);
    expect(peopleOf(w)).toEqual([
      ['d1', ANA, 1],
      ['d1', BEN, 1],
    ]);
    await w.save((s) => void s.sections.pop());
    const kit = kitSnapshots(w.room.requireEnv(), DOC, () => null);
    await kit.revert(id, { id: ANA, name: 'Ana' } as unknown as ItemRule['edited']['by']);
    expect(peopleOf(w)).toContainEqual(['d1', '', 1]);
  });

  it('a tab another site shares, as nobody, keeping who it knew', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    const { site } = w.stored();
    const second = { ...site.sections.at(-1)!, id: 'c2', source: diagram('d2') };
    const body = (sections: unknown[], updatedAt: number) => ({
      kind: 'body' as const,
      tabId: 't1',
      name: 'Site',
      data: JSON.stringify({ elements: [], site: { ...site, sections } }),
      updatedAt,
      members: [],
    });
    const later = Date.now() + 60_000;
    await w.room.receiveShares(DOC, 'other', [body([...site.sections, second], later)]);
    expect(peopleOf(w)).toEqual([
      ['d1', ANA, 1],
      ['d2', '', 1],
    ]);
    await w.room.receiveShares(DOC, 'other', [body(site.sections.slice(0, -1), later + 1)]);
    expect(peopleOf(w).map((r) => r[2])).toEqual([0, 0]);
  });

  it('what moves or is copied within the site keeps its first person', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    await w.save((s) => {
      const from = s.sections.pop()!;
      s.sections.unshift({ ...from, id: 'moved' }, { ...from, id: 'copied' });
    }, ben);
    expect(peopleOf(w)).toEqual([['d1', ANA, 1]]);
  });

  it('a section shown or hidden by a rule changes nobody', async () => {
    const w = await world();
    await w.connect(diagram('d1'), ben);
    const { id } = await w.rule({
      trigger: { kind: 'manual' },
      steps: [{ kind: 'show_section', section: 'c1', show: false }],
    });
    await w.send('POST', `/api/sites/${DOC}/automations/${id}/run`, {});
    await w.settled();
    expect(w.stored().site.sections.at(-1)!.root.props.hidden).toBe(true);
    expect(peopleOf(w)).toEqual([['d1', BEN, 1]]);
  });
});

describe('what it costs and keeps', () => {
  const writes = (w: World) => {
    w.db.exec(`CREATE TEMP TABLE counted (n INTEGER);
      CREATE TEMP TRIGGER i AFTER INSERT ON source_people BEGIN INSERT INTO counted VALUES (1); END;
      CREATE TEMP TRIGGER u AFTER UPDATE ON source_people BEGIN INSERT INTO counted VALUES (1); END;`);
    return () => w.rows('SELECT * FROM counted').length;
  };

  it('writes nothing on a save that changes no source', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    const count = writes(w);
    await w.save((s) => void (s.pages[0]!.title = 'Fresh Bread'), ben);
    await w.save((s) => void (s.sections.at(-1)!.source!.name = 'Renamed'), ben);
    expect(count()).toBe(0);
    await w.connect(diagram('d2'), ben);
    expect(count()).toBeGreaterThan(0);
  });

  it('drops what has been gone for thirty days, and never what the site shows', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    await w.connect(diagram('d2'), ben);
    w.db.exec("INSERT INTO source_traces VALUES ('x', 'p', 0)");
    const db = w.room.requireEnv().SITE_DB;
    await dropOldSourcePeople(db, Date.now() + SOURCE_KEPT_MS - 1);
    expect(peopleOf(w)).toHaveLength(2);
    // Said to be gone with a tab, and still shown: kept.
    w.db.exec('UPDATE source_people SET here = 0');
    await dropOldSourcePeople(db, Date.now() + SOURCE_KEPT_MS + 1);
    expect(peopleOf(w)).toEqual([['d2', BEN, 0]]);
    expect(w.rows('SELECT * FROM source_traces')).toEqual([]);
  });

  it('names nobody for a closed account', async () => {
    const w = await world();
    const ws = await w.open(BEN);
    const { site } = w.stored();
    const live = { ...site.sections[0]!, id: 'c9', kind: 'diagram', source: diagram('d9') };
    w.frame(ws, {
      kind: 'op',
      op: { kind: 'tab-meta', tabId: 't1', patch: { site: { ...site, sections: [live] } } },
    });
    expect(w.rows('SELECT person FROM source_traces')[0]!['person']).toMatch(/^[0-9a-f]{24}$/);
    await w.connect(diagram('d1'), ben);
    await w.room.anonymise(DOC, BEN);
    expect(peopleOf(w)).toEqual([['d1', '', 1]]);
    expect(w.rows('SELECT person FROM source_traces')).toEqual([{ person: '' }]);
  });
});

describe('a live op', () => {
  it('leaves a trace once, of what the site does not show yet, and one for everything past the most', async () => {
    const w = await world();
    await w.connect(diagram('d1'));
    const { sql } = w.room.state.storage;
    const room = { sql, writes: 1, noted: newNotedSources() };
    const op = (...ids: string[]) => ({
      kind: 'tab',
      tab: { site: { sections: ids.map((id) => ({ kind: 'diagram', source: diagram(id) })) } },
    });
    const traces = () => w.rows('SELECT source, person FROM source_traces');
    noteLiveSources(room, op('d1'), 'p');
    noteLiveSources(room, { kind: 'el' }, 'p');
    noteLiveSources(room, null, 'p');
    expect(traces()).toEqual([]);
    noteLiveSources(room, op('d1', 'd2'), 'p');
    noteLiveSources(room, op('d2'), 'p');
    noteLiveSources(room, op('d2'), null);
    expect(traces()).toHaveLength(2);
    const insert = w.db.prepare("INSERT INTO source_traces VALUES (?, 'p', 0)");
    for (let i = 0; i < SOURCE_TRACES_MAX; i += 1) insert.run(`x${i}`);
    noteLiveSources(room, op('d3'), 'p');
    expect(traces().filter((t) => t['source'] === '*')).toHaveLength(1);
    // Someone else's save of anything is then held to nobody too.
    await w.connect(diagram('d4'));
    expect(peopleOf(w)).toContainEqual(['d4', '', 1]);
  });
});
