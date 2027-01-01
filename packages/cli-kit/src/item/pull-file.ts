// The pull file (each product's docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28): the editor's own
// envelope, so "Import a copy" reads it, plus `<cli>Sync`, which the envelope parser ignores: the host it came from and
// each tab's revision and hashes. `hash` covers a tab's elements, which push sends; `settingsHash` covers everything
// else, which push names as not pushed.

import { sha256Hex } from '@liveworkspace/api-schema/sha256';
import { isRecord } from '@liveworkspace/model-core/is-record';
import { quoted, type CliItem } from './item';

export type TabHashes = { hash: string; settingsHash: string };
export type PulledTab = TabHashes & { rev: number };
export type PullSync = { host: string; pulledAt: number; tabs: Record<string, PulledTab> };

export type FileTab = { id: string; name: string; elements: readonly { id: string }[] };

// A pull file as the commands read and write it, whatever its product calls the item and the sync record in it.
// livediagram's own (its repository link's mirror files hold no time) fits it too.
export type PullFiles<File, Tab> = {
  suffix: string;
  parse: (text: string) => { ok: true; file: File } | { ok: false; message: string };
  text: (file: File) => string;
  tabHashes: (tab: Tab) => Promise<TabHashes>;
  isLocallyChanged: (file: File, hashes: Record<string, TabHashes>) => boolean;
  itemOf: (file: File) => { id: string; name: string; tabs: Tab[] };
  syncOf: (file: File) => { host: string; pulledAt?: number; tabs: Record<string, PulledTab> };
};

const SLUG_MAX = 60;
const ID_SLUG_LENGTH = 8;

// A name as a file name: lower-cased letters, digits and single dashes, at most SLUG_MAX characters; the id's first
// characters when nothing is left (CLI27).
export function fileSlug(name: string, id: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-|-$/g, '');
  return slug || id.slice(0, ID_SLUG_LENGTH);
}

export const idSlug = (id: string) => id.slice(0, ID_SLUG_LENGTH);

const sha256 = (text: string): Promise<string> => sha256Hex(new TextEncoder().encode(text));

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

// A tab in the file without a record, a record without a tab, or a tab hashing other than recorded.
export function tabsDiffer(
  recorded: Record<string, PulledTab>,
  hashes: Record<string, TabHashes>,
): boolean {
  if (!sameIds(Object.keys(hashes), Object.keys(recorded))) return true;
  return Object.entries(hashes).some(
    ([id, h]) => h.hash !== recorded[id]!.hash || h.settingsHash !== recorded[id]!.settingsHash,
  );
}

function isPulledTab(value: unknown): value is PulledTab {
  return (
    isRecord(value) &&
    typeof value.rev === 'number' &&
    typeof value.hash === 'string' &&
    typeof value.settingsHash === 'string'
  );
}

function readSync(value: unknown): PullSync | null {
  if (!isRecord(value) || typeof value.host !== 'string') return null;
  if (typeof value.pulledAt !== 'number') return null;
  if (!isRecord(value.tabs) || !Object.values(value.tabs).every(isPulledTab)) return null;
  return {
    host: value.host,
    pulledAt: value.pulledAt,
    tabs: value.tabs as Record<string, PulledTab>,
  };
}

export type EnvelopeFailure = 'not_json' | 'wrong_kind' | 'unsupported_version' | 'malformed';

export type PullFileBinding<Envelope, Tab, Key extends string> = {
  item: CliItem;
  // The sync record's key in the file: `<cli>Sync`.
  syncKey: Key;
  // The editor's envelope, its item, and what the editor takes as a tab (the product's model).
  parseEnvelope: (
    text: string,
  ) => { ok: true; envelope: Envelope } | { ok: false; failure: EnvelopeFailure };
  itemOf: (envelope: Envelope) => { id: string; name: string; tabs: Tab[] };
  isValidTab: (tab: unknown) => boolean;
  canonicalJson: (value: unknown) => string;
  // What a file of another kind is said to be.
  wrongKind: string;
};

export function createPullFile<
  Envelope extends object,
  Tab extends FileTab,
  const Key extends string,
>({
  item,
  syncKey,
  parseEnvelope,
  itemOf,
  isValidTab,
  canonicalJson,
  wrongKind,
}: PullFileBinding<Envelope, Tab, Key>): PullFiles<Envelope & Record<Key, PullSync>, Tab> {
  type File = Envelope & Record<Key, PullSync>;

  const failures: Record<EnvelopeFailure, string> = {
    not_json: 'not JSON',
    wrong_kind: wrongKind,
    unsupported_version: `written by a newer ${item.product.name}`,
    malformed: `its ${item.word} is malformed`,
  };

  // A pull file read back, or why it is not one; a tab edited into something the editor would refuse is named (E20).
  function parse(text: string): { ok: true; file: File } | { ok: false; message: string } {
    const parsed = parseEnvelope(text);
    if (!parsed.ok) return { ok: false, message: failures[parsed.failure] };
    // The envelope parse has already proved the text is a JSON object.
    const sync = readSync(Reflect.get(Object(JSON.parse(text)), syncKey));
    if (!sync) return { ok: false, message: `not pulled by the CLI (no ${syncKey})` };
    const invalid = itemOf(parsed.envelope).tabs.find((tab) => !isValidTab(tab));
    if (invalid) return { ok: false, message: `tab ${quoted(invalid.name)} is not a valid tab` };
    return { ok: true, file: { ...parsed.envelope, [syncKey]: sync } as File };
  }

  return {
    suffix: `.${item.product.name}.json`,
    parse,
    text: (file) => `${JSON.stringify(file, null, 2)}\n`,
    tabHashes: async ({ elements, ...settings }) => ({
      hash: await sha256(canonicalJson(elements)),
      settingsHash: await sha256(canonicalJson(settings)),
    }),
    isLocallyChanged: (file, hashes) => tabsDiffer(file[syncKey].tabs, hashes),
    itemOf,
    syncOf: (file) => file[syncKey],
  };
}
