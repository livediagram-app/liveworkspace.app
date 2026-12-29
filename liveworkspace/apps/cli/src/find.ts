// `liveworkspace find <words…>` (docs/specs/023-cli/cli.md "Commands"): one search across every app, as the MCP's
// find_items is. Each app's own list (`<noun> ls <words> --json`) runs in turn, and the rows come back as one list of
// refs (`plan:<id>`), the form every app's commands also take.

import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import type { AppEntry, AppSpec } from './apps';

// Each app's kind (its MCP ref word) and the noun its list command takes.
export const FIND_KINDS: Readonly<Record<string, { kind: string; noun: string }>> = {
  diagram: { kind: 'diagram', noun: 'document' },
  plan: { kind: 'plan', noun: 'project' },
  doc: { kind: 'doc', noun: 'document' },
  design: { kind: 'design', noun: 'design' },
  knowledge: { kind: 'knowledgebase', noun: 'document' },
  // livesites's list is `site ls` (its api keeps the fork's `design` noun, its CLI says site).
  site: { kind: 'site', noun: 'site' },
};

export type Found = { ref: string; kind: string; name: string; app: string };

type FindDeps = {
  io: CliIo;
  appIo: (entry: AppEntry) => CliIo;
  apps: readonly AppSpec[];
};

const VALUED = new Set(['--kind', '--limit', '--host', '--profile']);

// The words, and the flags find takes for itself; the rest pass to every app's list.
function parse(words: readonly string[]) {
  const query: string[] = [];
  const passed: string[] = [];
  let kind: string | undefined;
  let json = false;
  let quiet = false;
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (word === '--kind') kind = words[++i];
    // `--kind=plan` as well as `--kind plan`, as every other flag takes it; passed on, an app's list refused it.
    else if (word.startsWith('--kind=')) kind = word.slice('--kind='.length);
    else if (word === '--json') json = true;
    else if (word === '--quiet' || word === '-q') quiet = true;
    else if (VALUED.has(word)) passed.push(word, words[++i] ?? '');
    else if (word.startsWith('-')) passed.push(word);
    else query.push(word);
  }
  return { query, passed, kind, json, quiet };
}

// An app's JSON error line as the text one, `livediagram: error: …` and its hint; anything else as it came.
export function asText(text: string, command: string): string {
  try {
    const { message, hint } = JSON.parse(text) as { message?: unknown; hint?: unknown };
    if (typeof message !== 'string') return text;
    return `${command}: error: ${message}\n${typeof hint === 'string' ? `hint: ${hint}\n` : ''}`;
  } catch {
    return text;
  }
}

// The rows of a list's JSON answer: its one array of files, each with an id and a name.
function rowsOf(text: string): { id: string; name: string }[] {
  // An app that printed nothing (or not JSON) found nothing.
  let answer: Record<string, unknown>;
  try {
    answer = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return [];
  }
  const list = Object.values(answer).find(Array.isArray) as unknown[] | undefined;
  return (list ?? []).flatMap((row) => {
    const r = row as { id?: unknown; name?: unknown };
    return typeof r.id === 'string'
      ? [{ id: r.id, name: typeof r.name === 'string' ? r.name : '' }]
      : [];
  });
}

export async function find(words: readonly string[], deps: FindDeps): Promise<number> {
  const { query, passed, kind, json, quiet } = parse(words);
  const apps = deps.apps.filter((app) => FIND_KINDS[app.id]);
  const kinds = apps.map((app) => FIND_KINDS[app.id]!.kind);
  if (kind !== undefined && !kinds.includes(kind))
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `--kind ${kind || '""'} is not a kind; the kinds are ${kinds.join(', ')}`,
      hint: `${SUITE.name} find ${query.join(' ')} --kind ${kinds[0]}`.replace(/ {2,}/g, ' '),
    });
  const asked = apps.filter((app) => kind === undefined || FIND_KINDS[app.id]!.kind === kind);
  const found: Found[] = [];
  let failed = 0;
  let firstExit: number = EXIT.done;
  for (const app of asked) {
    const { kind: appKind, noun } = FIND_KINDS[app.id]!;
    const entry = await app.load();
    const io = deps.appIo(entry);
    let out = '';
    const code = await entry.run([noun, 'ls', ...query, ...passed, '--json'], {
      ...io,
      stdout: (text: string) => {
        out += text;
      },
      // The list runs under --json, so its errors come as JSON: said as text, naming the app, unless find's own
      // answer is JSON too.
      stderr: (text: string) => io.stderr(json ? text : asText(text, app.command)),
    } as never);
    if (code !== EXIT.done) {
      failed += 1;
      if (firstExit === EXIT.done) firstExit = code;
      continue;
    }
    for (const row of rowsOf(out))
      found.push({ ref: `${appKind}:${row.id}`, kind: appKind, name: row.name, app: app.command });
  }
  // Every app refused (no sign-in, no network): its errors are already on stderr.
  if (failed === asked.length) return firstExit;
  if (json) deps.io.stdout(`${JSON.stringify({ items: found })}\n`);
  else if (quiet) deps.io.stdout(found.map((f) => `${f.ref}\n`).join(''));
  else if (found.length === 0) deps.io.stdout('nothing found\n');
  else {
    const width = Math.max(...found.map((f) => f.ref.length)) + 2;
    deps.io.stdout(found.map((f) => `${f.ref.padEnd(width)}"${f.name}"  ${f.app}\n`).join(''));
  }
  return failed > 0 ? firstExit : EXIT.done;
}
