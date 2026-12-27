import { describe, expect, it } from 'vitest';
import {
  remapSourceIds,
  restoreHeldBackSources,
  sourcesWithoutText,
  tabSourcesOf,
  tabWithSourcesHeldBack,
  type DiagramSources,
} from './diagram-sources';

const RECORD: DiagramSources = {
  bridge: 'infra',
  files: [{ name: 'compose.yml', format: 'compose', hash: 'abcd1234', text: 'services: {}' }],
  env: 'staging',
  readAt: 1_700_000_000_000,
  nodes: { 'svc-web': { el: 'svc-web', label: 'web', note: 'image: nginx', iconId: 'nginx' } },
  edges: { 'svc-web>svc-db': 'arrow-1' },
};

describe('tabSourcesOf', () => {
  it('reads a sound record as it is', () => {
    expect(tabSourcesOf({ sources: RECORD })).toEqual(RECORD);
  });

  it('reads no record, or one that does not read, as none', () => {
    expect(tabSourcesOf({})).toBeNull();
    expect(tabSourcesOf({ sources: 'x' })).toBeNull();
    expect(tabSourcesOf({ sources: { ...RECORD, bridge: 'mermaid' } })).toBeNull();
    expect(tabSourcesOf({ sources: { ...RECORD, files: {} } })).toBeNull();
    expect(tabSourcesOf({ sources: { ...RECORD, nodes: [] } })).toBeNull();
    expect(tabSourcesOf({ sources: { ...RECORD, edges: null } })).toBeNull();
    expect(
      tabSourcesOf({ sources: { ...RECORD, files: [{ name: 'a', format: 'x' }] } }),
    ).toBeNull();
    expect(tabSourcesOf({ sources: { ...RECORD, files: [1] } })).toBeNull();
  });

  it('drops the entries that do not read and settles the rest', () => {
    const read = tabSourcesOf({
      sources: {
        ...RECORD,
        env: 3,
        readAt: 'yesterday',
        files: [{ name: 'a', format: 'b', hash: 'c', text: 5 }],
        nodes: { ok: { el: 'e', label: 1, iconId: 'i' }, bad: { label: 'x' }, worse: 7 },
        edges: { 'a>b': 'x', 'c>d': 4 },
      },
    });
    expect(read).toEqual({
      bridge: 'infra',
      files: [{ name: 'a', format: 'b', hash: 'c' }],
      readAt: 0,
      nodes: { ok: { el: 'e', iconId: 'i' } },
      edges: { 'a>b': 'x' },
    });
  });
});

describe('remapSourceIds', () => {
  it('renames each element id it knows and keeps the rest', () => {
    const ids = new Map([['svc-web', 'copy-web']]);
    expect(remapSourceIds(RECORD, ids)).toEqual({
      ...RECORD,
      nodes: { 'svc-web': { ...RECORD.nodes['svc-web'], el: 'copy-web' } },
      edges: { 'svc-web>svc-db': 'arrow-1' },
    });
    expect(remapSourceIds(RECORD, new Map([['arrow-1', 'a2']])).edges).toEqual({
      'svc-web>svc-db': 'a2',
    });
  });
});

describe("the record without its files' text", () => {
  const files = [{ name: 'compose.yml', format: 'compose', hash: 'abcd1234' }];

  it('keeps names and fingerprints, and of a drawn value only what the element still shows', () => {
    const web = { id: 'svc-web', label: 'web', note: 'edited since', iconId: 'nginx' };
    expect(sourcesWithoutText(RECORD, [web])).toEqual({
      ...RECORD,
      files,
      nodes: { 'svc-web': { el: 'svc-web', label: 'web', iconId: 'nginx' } },
    });
    // The element is gone: nothing of what it said.
    expect(sourcesWithoutText(RECORD, []).nodes).toEqual({ 'svc-web': { el: 'svc-web' } });
  });

  it('marks what a reader is handed, and leaves a tab without a record as it is', () => {
    const tab = { id: 't', sources: RECORD };
    const seen = tabWithSourcesHeldBack(tab);
    expect(seen.sources).toMatchObject({ files, heldBack: true });
    expect(JSON.stringify(seen)).not.toContain('services: {}');
    const plain = { id: 't' };
    expect(tabWithSourcesHeldBack(plain)).toBe(plain);
    // One that does not read is not handed on: nobody knows what it holds.
    expect(tabWithSourcesHeldBack({ id: 't', sources: { text: 'secret' } })).toEqual({ id: 't' });
    // A cleared one still says so (a changeset's relay).
    expect(tabWithSourcesHeldBack({ sources: null })).toEqual({ sources: null });
  });

  it('puts the stored record back on a write made from it', () => {
    const sent = { id: 't', ...tabWithSourcesHeldBack({ sources: RECORD }) };
    expect(restoreHeldBackSources(sent, { sources: RECORD })).toEqual({ id: 't', sources: RECORD });
    // Forgotten since: it stays forgotten.
    expect(restoreHeldBackSources(sent, {})).toEqual({ id: 't' });
    // A new tab: as sent, without the mark.
    const made = restoreHeldBackSources(sent, null);
    expect(made.sources).toMatchObject({ files });
    expect(made.sources).not.toHaveProperty('heldBack');
    const whole = { id: 't', sources: RECORD };
    expect(restoreHeldBackSources(whole, null)).toBe(whole);
  });
});
