// Every product CLI's pull file tests (CLI27, CLI28), run by its sync/pull-file.test.ts with its own envelope.
import { describe, expect, it } from 'vitest';
import type { CliItem } from '../../item/item';
import { fileSlug, idSlug, type FileTab, type PullFiles } from '../../item/pull-file';

type Element = { id: string; [field: string]: unknown };
type LooseTab = { id: string; name: string; elements: Element[] };

export type PullFileFacts<File, Tab extends FileTab> = {
  item: CliItem;
  files: PullFiles<File, Tab>;
  canonicalJson: (value: unknown) => string;
  // The item's fields beyond its name and tabs, and what a file of another kind is said to be.
  fields: Record<string, unknown>;
  wrongKind: string;
};

export function describePullFile<File, Tab extends FileTab>({
  item,
  files,
  canonicalJson,
  fields,
  wrongKind,
}: PullFileFacts<File, Tab>): void {
  const { noun, word } = item;
  const cli = item.product.name;
  const syncKey = `${cli}Sync`;
  const hashes = (of: LooseTab) => files.tabHashes(of as unknown as Tab);

  // docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28.

  const square: Element = {
    id: 'a',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
  };
  const tab = (over: Partial<LooseTab> = {}): LooseTab => ({
    id: 't1',
    name: 'Main',
    elements: [square],
    ...over,
  });

  const file = (tabs: LooseTab[] = [tab()]): File =>
    ({
      kind: `${cli}.${noun}`,
      schemaVersion: 1,
      exportedAt: 1,
      [noun]: { id: 'd1', name: 'Shop', ...fields, tabs },
      [syncKey]: {
        host: `https://${cli}.app`,
        pulledAt: 1,
        tabs: { t1: { rev: 4, hash: 'h', settingsHash: 's' } },
      },
    }) as File;

  describe('canonicalJson', () => {
    it('sorts object keys at every depth, and keeps array order', () => {
      expect(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }, 3] })).toBe('{"a":[{"c":2,"d":1},3],"b":1}');
      expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
    });
  });

  describe('tabHashes', () => {
    it('hashes the elements and the other fields apart, whatever the key order', async () => {
      const one = await hashes(tab());
      expect(one.hash).toMatch(/^[0-9a-f]{64}$/);
      const reordered = await hashes({ name: 'Main', elements: tab().elements, id: 't1' });
      expect(reordered).toEqual(one);
      const renamed = await hashes(tab({ name: 'Other' }));
      expect(renamed.hash).toBe(one.hash);
      expect(renamed.settingsHash).not.toBe(one.settingsHash);
      const moved = await hashes(tab({ elements: [{ ...square, x: 5 }] }));
      expect(moved.hash).not.toBe(one.hash);
      expect(moved.settingsHash).toBe(one.settingsHash);
    });
  });

  describe('isLocallyChanged', () => {
    const same = { t1: { hash: 'h', settingsHash: 's' } };
    it('is unchanged while every tab hashes as recorded', () => {
      expect(files.isLocallyChanged(file(), same)).toBe(false);
    });

    it('is changed by an edited tab, its elements or its settings', () => {
      expect(files.isLocallyChanged(file(), { t1: { hash: 'x', settingsHash: 's' } })).toBe(true);
      expect(files.isLocallyChanged(file(), { t1: { hash: 'h', settingsHash: 'x' } })).toBe(true);
    });

    it('is changed by a tab added or dropped', () => {
      expect(files.isLocallyChanged(file(), { ...same, t2: same.t1 })).toBe(true);
      expect(files.isLocallyChanged(file(), {})).toBe(true);
      expect(files.isLocallyChanged(file(), { t2: same.t1 })).toBe(true);
    });
  });

  describe('fileSlug', () => {
    it('lower-cases to letters, digits and dashes, at most 60, the id when nothing is left', () => {
      expect(fileSlug('Shop: Checkout flow (v2)!', 'abcdef123456')).toBe('shop-checkout-flow-v2');
      expect(fileSlug('Café', 'abcdef123456')).toBe('caf');
      expect(fileSlug('***', 'abcdef123456')).toBe('abcdef12');
      expect(fileSlug('x'.repeat(80), 'id')).toHaveLength(60);
      expect(fileSlug(`${'a'.repeat(59)}-b`, 'id')).toBe('a'.repeat(59));
      expect(idSlug('abcdef123456')).toBe('abcdef12');
    });
  });

  describe('pullFileText and parsePullFile', () => {
    it('round-trips, keeping the envelope the editor imports', () => {
      const text = files.text(file());
      expect(JSON.parse(text)).toMatchObject({
        kind: `${cli}.${noun}`,
        [syncKey]: { host: `https://${cli}.app` },
      });
      expect(files.parse(text)).toEqual({ ok: true, file: file() });
    });

    it('refuses what is not a pull file, naming why', () => {
      expect(files.parse('{')).toEqual({ ok: false, message: 'not JSON' });
      expect(files.parse(`{"kind":"${cli}.tab"}`)).toEqual({
        ok: false,
        message: wrongKind,
      });
      expect(files.parse(JSON.stringify({ ...file(), schemaVersion: 9 }))).toEqual({
        ok: false,
        message: `written by a newer ${cli}`,
      });
      expect(files.parse(JSON.stringify({ ...file(), [noun]: { id: 'd1' } }))).toEqual({
        ok: false,
        message: `its ${word} is malformed`,
      });
      const { [syncKey]: _s, ...exported } = file() as Record<string, unknown>;
      expect(files.parse(JSON.stringify(exported))).toEqual({
        ok: false,
        message: `not pulled by the CLI (no ${syncKey})`,
      });
      expect(files.parse(JSON.stringify({ ...file(), [syncKey]: { host: 1, tabs: {} } }))).toEqual({
        ok: false,
        message: `not pulled by the CLI (no ${syncKey})`,
      });
      expect(
        files.parse(
          JSON.stringify({
            ...file(),
            [syncKey]: { ...files.syncOf(file()), tabs: { t1: { rev: 'x' } } },
          }),
        ),
      ).toEqual({
        ok: false,
        message: `not pulled by the CLI (no ${syncKey})`,
      });
    });

    it('names a tab that is no longer a valid tab', () => {
      const broken = JSON.parse(
        files.text(file([tab({ name: 'Flow', elements: [{ id: 'a', type: 'shape' }] as never })])),
      ) as unknown;
      expect(files.parse(JSON.stringify(broken))).toEqual({
        ok: false,
        message: 'tab "Flow" is not a valid tab',
      });
    });
  });

  describe('a pull file whose pulledAt is not a time', () => {
    it('is not a pull file', () => {
      const text = JSON.stringify({
        ...file(),
        [syncKey]: { ...files.syncOf(file()), pulledAt: 'x' },
      });
      expect(files.parse(text)).toEqual({
        ok: false,
        message: `not pulled by the CLI (no ${syncKey})`,
      });
    });
  });
}
