// The Claude plugin bundle (liveworkspace/claude-plugin, liveworkspace/docs/specs/021-mcp/claude-plugin.md "Kept
// honest"): its manifest and its one MCP entry, each skill's front matter, every tool name and resource its skills and
// README mention still served, its eval fixtures equal to what list_app_tools answers, and nothing in the folder the
// directory refuses or that should stay private. turbo.json declares the folder as this suite's input.
import { lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadWorld } from '../eval/score';
import { CORE_TOOLS, coreToolsWith, runCore, type CoreContext } from './core';
import { LISTING } from './listing';

const REPO = join(import.meta.dirname, '..', '..', '..', '..');
const PLUGIN = join(REPO, 'liveworkspace', 'claude-plugin');

// Every file in the plugin folder, by its path inside it, symlinks included (lstat), never followed.
function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const stat = lstatSync(path);
    if (stat.isDirectory() && !stat.isSymbolicLink()) return filesIn(path);
    return [relative(PLUGIN, path)];
  });
}

const FILES = filesIn(PLUGIN);
const read = (path: string) => readFileSync(join(PLUGIN, path), 'utf8');
const json = (path: string): Record<string, unknown> =>
  JSON.parse(read(path)) as Record<string, unknown>;

const world = loadWorld();
const catalogues = [...world.catalogues.values()];

// Every tool name the one MCP serves, under its own names, and every argument any of them takes.
const TOOL_NAMES = new Set([
  ...CORE_TOOLS.map((t) => t.name),
  ...catalogues.flatMap((c) => c.tools.map((t) => t.name)),
]);
// Every property name anywhere in a schema, nested ones too (a comment's needsResponse sits inside each change).
function propertyNames(schema: unknown): string[] {
  if (Array.isArray(schema)) return schema.flatMap(propertyNames);
  if (!schema || typeof schema !== 'object') return [];
  const node = schema as Record<string, unknown>;
  const own =
    node.properties && typeof node.properties === 'object' ? Object.keys(node.properties) : [];
  return [...own, ...Object.values(node).flatMap(propertyNames)];
}
const ARGUMENTS = new Set(
  [...CORE_TOOLS, ...catalogues.flatMap((c) => c.tools)].flatMap((t) =>
    propertyNames(t.inputSchema),
  ),
);
// The words an answer carries that a skill tells Claude to act on, which are no tool's argument.
const ANSWER_FIELDS = new Set(['guide', 'next', 'note']);

const SKILLS = FILES.filter((f) => /^skills\/[^/]+\/SKILL\.md$/.test(f));

type FrontMatter = { keys: string[]; values: Record<string, string>; body: string };

// A SKILL.md's front matter: `---` on line 1, then one `key: value` a line (the only shape these skills use, and one
// every YAML reader takes alike), then `---`. Null when it is not there.
function frontMatter(text: string): FrontMatter | null {
  const lines = text.split('\n');
  if (lines[0] !== '---') return null;
  const end = lines.indexOf('---', 1);
  if (end === -1) return null;
  const values: Record<string, string> = {};
  const keys: string[] = [];
  for (const line of lines.slice(1, end)) {
    const colon = line.indexOf(': ');
    if (colon <= 0) return null;
    const key = line.slice(0, colon);
    keys.push(key);
    values[key] = line.slice(colon + 2);
  }
  return { keys, values, body: lines.slice(end + 1).join('\n') };
}

// The names a text mentions that read as a tool or an argument: snake_case words anywhere, and camelCase words in
// code spans. A word inside a URL is left out.
function mentionedNames(text: string): string[] {
  const plain = text.replace(/https?:\/\/\S+/g, ' ');
  const snake = plain.match(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g) ?? [];
  const camel = [...plain.matchAll(/`([a-z]+[A-Z][A-Za-z]*)`/g)].map((m) => m[1]!);
  return [...new Set([...snake, ...camel])];
}

// The text a README's word count counts: no fenced code blocks.
function proseWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .split(/\s+/)
    .filter((w) => /[A-Za-z]/.test(w)).length;
}

describe('the Claude plugin: helpers', () => {
  it('reads front matter only when it opens the file', () => {
    expect(frontMatter('---\nname: a\ndescription: b c\n---\nbody')).toEqual({
      keys: ['name', 'description'],
      values: { name: 'a', description: 'b c' },
      body: 'body',
    });
    expect(frontMatter('\n---\nname: a\n---')).toBeNull();
    expect(frontMatter('---\nname: a')).toBeNull();
    expect(frontMatter('---\n- a list\n---')).toBeNull();
  });

  it('finds snake_case names and camelCase code spans, never inside a URL', () => {
    expect(
      mentionedNames(
        'Call `find_items`, then change_cards with `needsResponse`; see https://x.app/a_b and plainCamel.',
      ),
    ).toEqual(['find_items', 'change_cards', 'needsResponse']);
  });

  it('counts prose words outside code blocks', () => {
    expect(proseWords('One two\n```\nthree four five\n```\nsix 42')).toBe(3);
  });
});

describe('the Claude plugin: manifest', () => {
  const manifest = json('.claude-plugin/plugin.json');

  it('has a name the directory takes, and its description, author and version', () => {
    expect(manifest.name).toBe('liveworkspace');
    expect(String(manifest.name)).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/);
    expect(String(manifest.name)).not.toMatch(
      /^(claude|anthropic|anthropics|official|plugin|mcp|test)$|^(claude|anthropic|anthropics|cc-plugin)-/,
    );
    expect(typeof manifest.description).toBe('string');
    expect((manifest.author as { name?: unknown }).name).toBe('liveworkspace');
    expect(String(manifest.version)).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.license).toBe('MIT');
  });

  it('links the listing over https, its docs the connector listing’s', () => {
    for (const key of [
      'homepage',
      'documentationUrl',
      'supportUrl',
      'privacyPolicyUrl',
      'termsOfServiceUrl',
    ])
      expect(String(manifest[key]), key).toMatch(/^https:\/\//);
    expect(manifest.documentationUrl).toBe(LISTING.documentationUrl);
  });

  it('names an icon inside the folder that is a PNG', () => {
    const icon = String(manifest.icon).replace(/^\.\//, '');
    expect(FILES).toContain(icon);
    expect(readFileSync(join(PLUGIN, icon)).subarray(1, 4).toString('latin1')).toBe('PNG');
  });

  it('connects to the one MCP at the connector listing’s URL, over http, and nothing else', () => {
    expect(json('.mcp.json')).toEqual({
      mcpServers: { liveworkspace: { type: 'http', url: LISTING.remoteUrl } },
    });
    expect(LISTING.remoteUrl).toBe('https://mcp.liveworkspace.app/mcp');
  });
});

describe('the Claude plugin: skills', () => {
  it('has a skill for the connection and one for every app with tools here', () => {
    const names = SKILLS.map((f) => f.split('/')[1]).sort();
    expect(names).toEqual(['liveworkspace', ...catalogues.map((c) => c.spec.app)].sort());
  });

  it.each(SKILLS)('%s has front matter every surface takes', (path) => {
    const parsed = frontMatter(read(path));
    expect(parsed).not.toBeNull();
    expect(parsed!.keys).toEqual(['name', 'description']);
    expect(parsed!.values.name).toBe(path.split('/')[1]);
    const description = parsed!.values.description!;
    expect(description.length).toBeGreaterThan(80);
    expect(description.length).toBeLessThanOrEqual(1024);
    // A plain scalar: nothing a YAML reader would take for a list, a map, a quote or a comment.
    expect(description).not.toMatch(/^[-[{"'>|&*!%@`]|: | #/);
    expect(description).not.toMatch(/[<>]/);
    expect(parsed!.body.trim().length).toBeGreaterThan(0);
  });

  it('mentions only tools and arguments the one MCP has', () => {
    const unknown = [...SKILLS, 'README.md'].flatMap((path) =>
      mentionedNames(read(path))
        .filter((name) => !TOOL_NAMES.has(name) && !ARGUMENTS.has(name) && !ANSWER_FIELDS.has(name))
        .map((name) => `${path}: ${name}`),
    );
    expect(unknown).toEqual([]);
  });

  it('names every core verb, and reaches every kind', () => {
    const all = SKILLS.map(read).join('\n');
    const core = CORE_TOOLS.map((t) => t.name).filter((name) => !all.includes(name));
    expect(core).toEqual([]);
    for (const c of catalogues) expect(all, c.spec.kind).toContain(`"${c.spec.kind}"`);
  });

  it('names only resources an app’s MCP serves', () => {
    const uris = [
      ...new Set(SKILLS.flatMap((path) => read(path).match(/\blive[a-z]+:\/\/[a-z/-]+/g) ?? [])),
    ];
    expect(uris.length).toBeGreaterThan(0);
    for (const uri of uris) {
      const app = uri.slice(0, uri.indexOf(':'));
      const dir = join(REPO, app, 'packages', 'agent-verbs', 'src', 'mcp');
      const served = readdirSync(dir)
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .some((f) => readFileSync(join(dir, f), 'utf8').includes(`'${uri}'`));
      expect(served, uri).toBe(true);
    }
  });
});

describe('the Claude plugin: evals', () => {
  it('mocks only core verbs, so a case runs as the one MCP lists its tools', () => {
    const mocked = FILES.filter((f) => /^evals\/mocks\/liveworkspace\/[^/]+\.md$/.test(f)).map(
      (f) => f.slice('evals/mocks/liveworkspace/'.length).replace(/\.md$/, ''),
    );
    expect(mocked.sort()).toEqual(CORE_TOOLS.map((t) => t.name).sort());
  });

  it('answers list_app_tools as the server does, each app’s guidance included', async () => {
    const ctx: CoreContext = {
      allowed: catalogues.map((c) => c.spec),
      catalogue: async (spec) => world.catalogues.get(spec.app)!,
      call: async () => ({ content: [] }),
      guide: async (spec) =>
        world.catalogues.get(spec.app)!.rewrite(world.recorded.get(spec.app)!.instructions),
    };
    expect(coreToolsWith(catalogues).length).toBe(CORE_TOOLS.length);
    for (const c of catalogues) {
      const answer = await runCore(ctx, 'list_app_tools', { kind: c.spec.kind });
      const expected = `${JSON.stringify(answer!.structuredContent, null, 2)}\n`;
      const path = `evals/mocks/liveworkspace/fixtures/tools-${c.spec.kind}.json`;
      // `UPDATE_PLUGIN_FIXTURES=1 vitest run src/claude-plugin.test.ts` writes them again after a tool change.
      if (process.env.UPDATE_PLUGIN_FIXTURES) writeFileSync(join(PLUGIN, path), expected);
      expect(read(path), path).toBe(expected);
    }
  });
});

describe('the Claude plugin: folder', () => {
  it('has a README of at least 40 words outside code and a LICENSE', () => {
    expect(proseWords(read('README.md'))).toBeGreaterThanOrEqual(40);
    expect(read('LICENSE')).toMatch(/^MIT License/);
  });

  it('holds no symlink, system file or oversized file, and names safe on every system', () => {
    for (const file of FILES) {
      const stat = lstatSync(join(PLUGIN, file));
      expect(stat.isSymbolicLink(), file).toBe(false);
      expect(stat.size, file).toBeLessThan(256 * 1024);
      for (const part of file.split('/')) {
        expect(part, file).not.toMatch(/^(\.DS_Store|Thumbs\.db|desktop\.ini|__MACOSX)$/i);
        expect(part, file).toMatch(/^[A-Za-z0-9._-]+$/);
        expect(part, file).not.toMatch(/[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i);
      }
    }
    const lower = FILES.map((f) => f.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
    expect(FILES.length).toBeLessThan(512);
  });

  it('carries no hooks, scripts or anything shaped like a credential', () => {
    expect(FILES.filter((f) => /^(hooks|bin|scripts)\/|\.(sh|js|mjs|py|exe)$/.test(f))).toEqual([]);
    const text = FILES.filter((f) => !f.endsWith('.png'));
    for (const file of text)
      expect(read(file), file).not.toMatch(
        /\b(lwt|lwm|lwr|lvd)_[A-Za-z0-9]{8,}|Bearer\s+[A-Za-z0-9._-]{12,}|sk-ant-/,
      );
  });
});
