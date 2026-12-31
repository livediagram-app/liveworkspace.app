// livediagram.toml (docs/specs/027-repositories/repository-link.md "The link file"; blueprint "The link file"):
// read with smol-toml (RL1), then checked key by key. Unknown keys are refused by name at every level the spec
// names, so a typo never silently does nothing; `[hooks]` and `[[sources]]` are checked and left unread (RL2).

import { MIRROR_LEVELS } from '@livediagram/agent-verbs';
import { parse, type TomlError } from 'smol-toml';
import { didYouMean } from '@liveworkspace/cli-kit/did-you-mean';
import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT, type ExitCode } from '@liveworkspace/cli-kit/exit-codes';
import { dirname, tidyPath } from './posix';
import { LINK_ID_MAX, MIRROR_DEFAULT_DIR, MIRROR_DEFAULT_LEVEL } from './constants';

export type MirrorLevel = (typeof MIRROR_LEVELS)[number];

export type LinkFile = {
  // The real path of livediagram.toml.
  path: string;
  // Its directory.
  root: string;
  // An origin; null: the active profile's.
  host: string | null;
  covers: { folder: string | null; documents: string[] };
  // dir: normalised, POSIX separators, relative to root.
  // images: save the documents' images beside their mirror files.
  // inCharge: with the GitHub App connected, the documents are kept in the repository (github-diagrams.md).
  mirror: { level: MirrorLevel; dir: string; images: boolean; inCharge: boolean };
  // Validated; read by the git slice.
  hooks: { block: boolean };
  // [[sources]], owned by diagram-sources; unread in this slice.
  sources: Record<string, unknown>[];
};

const KEYS: Record<string, readonly string[]> = {
  '': ['host', 'covers', 'mirror', 'hooks', 'sources'],
  covers: ['folder', 'documents'],
  mirror: ['level', 'dir', 'images', 'in_charge'],
  hooks: ['block'],
};

type Table = Record<string, unknown>;

const isTable = (value: unknown): value is Table =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);

const refuse = (exit: ExitCode, code: string, message: string, hint?: string) =>
  new CliError({ exit, code, message, ...(hint ? { hint } : {}) });

// smol-toml throws a TomlError for every text it cannot read.
function syntaxError(err: TomlError, path: string): CliError {
  const reason = err.message.split('\n')[0]!.replace(/^Invalid TOML document: /, '');
  return refuse(
    EXIT.usage,
    'link_syntax',
    `${path} line ${err.line}, column ${err.column}: ${reason}`,
    'fix the line; livediagram.toml is TOML',
  );
}

function checkKeys(table: Table, name: string, path: string): void {
  const known = KEYS[name]!;
  const unknown = Object.keys(table).find((key) => !known.includes(key));
  if (unknown === undefined) return;
  const near = didYouMean(unknown, known);
  throw new CliError({
    exit: EXIT.usage,
    code: 'unknown_key',
    message: `${path}: unknown key "${name ? `${name}.` : ''}${unknown}"`,
    ...(near ? { lines: [`did you mean: ${near}`] } : {}),
    hint: name
      ? `the keys of [${name}]: ${known.join(', ')}`
      : `the top-level keys: ${known.join(', ')}`,
  });
}

const wrongType = (path: string, key: string, type: string) =>
  refuse(
    EXIT.usage,
    'wrong_type',
    `${path}: ${key} must be ${type}`,
    'livediagram link init --help',
  );

// A table that may be absent: its keys checked, or an empty one.
function tableAt(root: Table, name: string, path: string): Table {
  const value = root[name];
  if (value === undefined) return {};
  if (!isTable(value)) throw wrongType(path, name, 'a table');
  checkKeys(value, name, path);
  return value;
}

// `name` is the key as the refusal names it: `host`, `covers.folder`.
function stringAt(table: Table, key: string, name: string, path: string): string | null {
  const value = table[key];
  if (value === undefined) return null;
  if (typeof value !== 'string') throw wrongType(path, name, 'a string');
  return value;
}

function originOf(value: string, path: string): string {
  const invalid = () =>
    refuse(
      EXIT.rejected,
      'invalid_host',
      `${path}: host must be an origin such as https://www.livediagram.app, not ${value}`,
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  if (
    (url.protocol !== 'https:' && url.protocol !== 'http:') ||
    url.pathname !== '/' ||
    url.search !== '' ||
    url.hash !== '' ||
    value.includes('?') ||
    value.includes('#')
  )
    throw invalid();
  return url.origin;
}

function checkId(id: string, key: string, path: string): string {
  if (id === '' || /\s/.test(id) || id.length > LINK_ID_MAX)
    throw refuse(
      EXIT.rejected,
      'empty_id',
      `${path}: ${key} holds an empty or spaced id`,
      'livediagram link ls',
    );
  return id;
}

function coversOf(table: Table, path: string): LinkFile['covers'] {
  const folder = stringAt(table, 'folder', 'covers.folder', path);
  const listed = table.documents;
  if (
    listed !== undefined &&
    (!Array.isArray(listed) || !listed.every((d) => typeof d === 'string'))
  )
    throw wrongType(path, 'covers.documents', 'an array of strings');
  const documents = listed ?? [];
  if (folder === null && documents.length === 0)
    throw refuse(
      EXIT.rejected,
      'no_coverage',
      `${path}: [covers] needs a folder, documents, or both`,
      'livediagram link init --folder <folder>',
    );
  if (folder !== null) checkId(folder, 'covers.folder', path);
  const seen = new Set<string>();
  for (const id of documents) {
    checkId(id, 'covers.documents', path);
    if (seen.has(id))
      throw refuse(
        EXIT.rejected,
        'duplicate_document',
        `${path}: covers.documents lists ${id} twice`,
      );
    seen.add(id);
  }
  return { folder, documents };
}

// `dir` normalised to POSIX segments; `.` is the link root itself; `..`, absolute and empty are refused (RL3).
function dirOf(value: string, root: string, path: string): string {
  const slashed = value.replace(/\\/g, '/');
  if (slashed.trim() === '' || slashed.startsWith('/') || slashed.split('/').includes('..'))
    throw refuse(
      EXIT.rejected,
      'invalid_dir',
      `${path}: mirror.dir must stay inside ${root}, not "${value}"`,
    );
  return tidyPath(slashed);
}

function mirrorOf(table: Table, root: string, path: string): LinkFile['mirror'] {
  const level = table.level;
  const dir = table.dir;
  if (level !== undefined && typeof level !== 'string')
    throw wrongType(path, 'mirror.level', 'a string');
  if (dir !== undefined && typeof dir !== 'string') throw wrongType(path, 'mirror.dir', 'a string');
  if (level !== undefined && !MIRROR_LEVELS.some((l) => l === level))
    throw refuse(
      EXIT.rejected,
      'invalid_level',
      `${path}: mirror.level must be none, index or files, not "${level}"`,
    );
  const images = table.images;
  if (images !== undefined && typeof images !== 'boolean')
    throw wrongType(path, 'mirror.images', 'a boolean');
  if (images && level !== 'files')
    throw refuse(
      EXIT.rejected,
      'images_need_files',
      `${path}: mirror.images saves images beside mirror files, which level "${level ?? MIRROR_DEFAULT_LEVEL}" does not write`,
      'set level = "files", or remove images',
    );
  const inCharge = table.in_charge;
  if (inCharge !== undefined && typeof inCharge !== 'boolean')
    throw wrongType(path, 'mirror.in_charge', 'a boolean');
  if (inCharge && level !== 'files')
    throw refuse(
      EXIT.rejected,
      'in_charge_needs_files',
      `${path}: mirror.in_charge keeps the diagrams in their mirror files, which level "${level ?? MIRROR_DEFAULT_LEVEL}" does not write`,
      'set level = "files", or remove in_charge',
    );
  return {
    level: (level ?? MIRROR_DEFAULT_LEVEL) as MirrorLevel,
    dir: dir === undefined ? MIRROR_DEFAULT_DIR : dirOf(dir, root, path),
    images: images ?? false,
    inCharge: inCharge ?? false,
  };
}

export function parseLinkFile(text: string, path: string): LinkFile {
  let raw: Table;
  try {
    raw = parse(text);
  } catch (err) {
    throw syntaxError(err as TomlError, path);
  }
  checkKeys(raw, '', path);
  const root = dirname(path);
  const host = stringAt(raw, 'host', 'host', path);
  const covers = tableAt(raw, 'covers', path);
  const mirror = tableAt(raw, 'mirror', path);
  const hooks = tableAt(raw, 'hooks', path);
  const sources = raw.sources;
  if (sources !== undefined && (!Array.isArray(sources) || !sources.every(isTable)))
    throw wrongType(path, 'sources', 'an array of tables');
  const block = hooks.block;
  if (block !== undefined && typeof block !== 'boolean')
    throw wrongType(path, 'hooks.block', 'a boolean');
  return {
    path,
    root,
    host: host === null ? null : originOf(host, path),
    covers: coversOf(covers, path),
    mirror: mirrorOf(mirror, root, path),
    hooks: { block: block ?? false },
    sources: sources ?? [],
  };
}

const tomlString = (value: string) => JSON.stringify(value);

// What `link init` writes (blueprint "The link file", final copy): keys in this order, LF endings; `host` always
// (RL28), `folder`, `documents` and `[mirror]` only when given.
export function linkFileText(link: {
  host: string;
  folder?: string | null;
  documents: readonly string[];
  level?: MirrorLevel;
  images?: boolean;
}): string {
  return [
    `# This repository's diagrams live in livediagram; see ${link.host}/help/developers/repositories/`,
    `host = ${tomlString(link.host)}`,
    '',
    '[covers]',
    ...(link.folder ? [`folder = ${tomlString(link.folder)}`] : []),
    ...(link.documents.length > 0
      ? [`documents = [${link.documents.map(tomlString).join(', ')}]`]
      : []),
    ...(link.level ? ['', '[mirror]', `level = ${tomlString(link.level)}`] : []),
    ...(link.images
      ? [
          "images = true # saves the diagrams' images here too: in a public repository, anyone can see them",
        ]
      : []),
    '',
  ].join('\n');
}

// Two hosts as one site: their origins, a leading `www.` ignored, as `parseDocumentUrl` compares (RL5).
export { sameHost } from '@liveworkspace/cli-kit/hosts';
