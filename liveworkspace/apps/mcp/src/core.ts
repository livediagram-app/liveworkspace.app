// The core verbs, always listed (liveworkspace/docs/specs/021-mcp/mcp.md "Three layers"): twelve tools that work on
// any item by its ref, each mapped onto the app's own tools (view_image, list_folders and move_item onto its api), plus the two that
// reach an app's editing tools. core-tools.ts holds how each is listed; this module runs them.
import {
  APPS,
  CREATE_KINDS,
  KINDS,
  appOfKind,
  parseRef,
  refOf,
  type AppId,
  type AppSpec,
} from './apps';
import { nameRewriter, rewriteUnquoted, type AppCatalogue, type ListedTool } from './catalogue';
import type { ToolResult } from './app-client';
import { TokenRefused } from './app-refusal';
import { refusalWords } from './grants';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { unknownKeyRefusal } from '@liveworkspace/mcp-kit/unknown-keys';
import { retiredToolRefusal } from './retired-tools';
import { toolArguments } from './tool-arguments';
import { CORE_NAMES, CORE_TOOLS } from './core-tools';
import { listFolders, moveItem, type FolderReader } from './folder-tools';
import { viewImage, type PictureReader } from './view-image';
import { NOT_AN_ITEM_ADDRESS, appOfAddress, isAddress, type AppOrigins } from './item-links';

export { CORE_NAMES, CORE_TOOLS };

// What a core verb needs from the request: the apps this connection may reach, each one's catalogue, and a call
// to an app's own tool by its own name.
export type CoreContext = {
  allowed: readonly AppSpec[];
  // The apps out of reach that the connection's approval never offered (grants.ts).
  notOffered?: ReadonlySet<AppId>;
  // The apps this request went on without, in words (app-refusal.ts); null for none.
  leftOut?: () => string | null;
  catalogue: (spec: AppSpec) => Promise<AppCatalogue>;
  call: (spec: AppSpec, appTool: string, args: Record<string, unknown>) => Promise<ToolResult>;
  // The app's own MCP guidance, for list_app_tools; absent (the eval), none is given.
  guide?: (spec: AppSpec) => Promise<string>;
  // Where each app's editor is, for an item named by its address; absent, on its own site.
  origins?: AppOrigins;
} & PictureReader &
  FolderReader;

export function textResult(value: unknown, isError = false): ToolResult {
  return {
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
    ...(isError ? { isError: true } : {}),
  };
}

const refused = (message: string) => textResult(message, true);

function allowedSpec(ctx: CoreContext, spec: AppSpec | null): AppSpec | null {
  return spec && ctx.allowed.some((a) => a.app === spec.app) ? spec : null;
}

function notAllowed(ctx: CoreContext, spec: AppSpec): ToolResult {
  return refused(refusalWords(spec, ctx.notOffered));
}

function byRef(ctx: CoreContext, args: Record<string, unknown>) {
  // An address goes on as it is: the app's own tool opens it, as the person (@liveworkspace/mcp-kit/item-link).
  if (isAddress(args.ref)) {
    const spec = appOfAddress(args.ref, ctx.origins);
    if (!spec) return { error: refused(NOT_AN_ITEM_ADDRESS) };
    if (!allowedSpec(ctx, spec)) return { error: notAllowed(ctx, spec) };
    return { spec, id: args.ref.trim() };
  }
  const parsed = parseRef(args.ref);
  if (!parsed)
    return {
      error: refused(
        `ref must be "<kind>:<id>", the kind one of ${KINDS.join(', ')} (find_items answers refs).`,
      ),
    };
  if (!allowedSpec(ctx, parsed.spec)) return { error: notAllowed(ctx, parsed.spec) };
  return { spec: parsed.spec, id: parsed.id };
}

// The matches an app's find, list_trash or create tool answered, each marked with its ref: the first array of
// objects with an id in its structured answer, or the answer itself when it is one item.
function withRefs(spec: AppSpec, result: ToolResult): Record<string, unknown>[] {
  const structured = result.structuredContent ?? parseText(result);
  if (!structured) return [];
  for (const value of Object.values(structured)) {
    if (Array.isArray(value) && value.every((v) => v && typeof v === 'object'))
      return (value as Record<string, unknown>[]).map((entry) => mark(spec, entry));
  }
  return [];
}

function mark(spec: AppSpec, entry: Record<string, unknown>): Record<string, unknown> {
  const id =
    typeof entry.id === 'string'
      ? entry.id
      : typeof entry[spec.idParam] === 'string'
        ? entry[spec.idParam]
        : null;
  return id
    ? { ref: refOf(spec, id as string), kind: spec.kind, ...entry }
    : { kind: spec.kind, ...entry };
}

function parseText(result: ToolResult): Record<string, unknown> | null {
  const text = result.content.find((c) => c.type === 'text')?.text;
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function errorText(result: ToolResult): string {
  return result.content.find((c) => c.type === 'text')?.text ?? 'failed';
}

// An app's Trash narrowed as find_items narrows a library: list_trash takes no query, so the words (each in the name,
// case aside) are looked for here, or the whole Trash came back whatever was asked.
function inTrash(items: Record<string, unknown>[], query: unknown): Record<string, unknown>[] {
  const words = typeof query === 'string' ? query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  return words.length
    ? items.filter((item) => {
        const name = typeof item.name === 'string' ? item.name.toLowerCase() : '';
        return words.every((word) => name.includes(word));
      })
    : items;
}

// Where find_items looks besides the library, and how an app's find tool is asked for each.
const FIND_ASKS: Readonly<Record<string, Record<string, unknown>>> = {
  archived: { archived: true },
  shared: { shared: true },
};

// A search of the library that finds nothing says where else the item may be, and asks nothing more itself: a second
// list in every app would double what every miss costs (mcp.md "Items shared with the person").
const SHARED_NOTE =
  'Nothing in the library matches. To search what other people shared with the person, call find_items again with where "shared".';

// At most this many from each app, and when the call gives no limit. An app is asked for one more than is shown, so a
// list cut short is known without another call (mcp.md "A list cut short says so").
const FIND_LIMIT_MAX = 50;
const FIND_LIMIT = 20;

const moreNote = (kinds: readonly string[], limit: number) =>
  `Only the first ${limit} are shown of these kinds, which have more: ${kinds.join(', ')}. ` +
  (limit < FIND_LIMIT_MAX
    ? `Call find_items again with a higher limit (up to ${FIND_LIMIT_MAX}) or a narrower query for the rest.`
    : 'Call find_items again with a narrower query for the rest.');

async function findItems(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const kind = typeof args.kind === 'string' ? args.kind : null;
  const asked = kind ? appOfKind(kind) : null;
  const only = allowedSpec(ctx, asked);
  if (kind && !only)
    return asked ? notAllowed(ctx, asked) : refused(`kind must be one of ${KINDS.join(', ')}.`);
  const specs = only ? [only] : ctx.allowed;
  const where = args.where ?? 'library';
  if (typeof where !== 'string' || !['library', 'trash', ...Object.keys(FIND_ASKS)].includes(where))
    return refused('where must be one of library, shared, archived, trash.');
  const asksLimit = typeof args.limit === 'number';
  const limit = asksLimit
    ? Math.min(FIND_LIMIT_MAX, Math.max(1, Math.floor(args.limit as number)))
    : FIND_LIMIT;
  const answers = await Promise.all(
    specs.map(async (spec) => {
      try {
        const result =
          where === 'trash'
            ? await ctx.call(spec, spec.core.listTrash, {})
            : await ctx.call(spec, spec.core.find, {
                ...(typeof args.query === 'string' && args.query ? { query: args.query } : {}),
                ...FIND_ASKS[where],
                limit: limit + 1,
              });
        if (result.isError) return { spec, error: errorText(result) };
        const found = withRefs(spec, result);
        const matches = where === 'trash' ? inTrash(found, args.query) : found;
        // The Trash comes whole, and is cut only at a limit that was asked for.
        const cut = (where !== 'trash' || asksLimit) && matches.length > limit;
        return { spec, items: cut ? matches.slice(0, limit) : matches, cut };
      } catch (err) {
        if (err instanceof TokenRefused) throw err;
        return { spec, error: err instanceof Error ? err.message : 'failed' };
      }
    }),
  );
  const items = answers.flatMap((a) => a.items ?? []);
  const cut = answers.filter((a) => a.cut).map((a) => a.spec.kind);
  const failed = answers.filter((a) => a.error).map((a) => ({ kind: a.spec.kind, error: a.error }));
  const missed = where === 'library' && items.length === 0 && typeof args.query === 'string';
  const value = {
    count: items.length,
    items,
    ...(cut.length ? { more: moreNote(cut, limit) } : {}),
    ...(missed && args.query ? { note: SHARED_NOTE } : {}),
    ...(failed.length ? { failed } : {}),
  };
  return { ...textResult(value), structuredContent: value };
}

async function createItem(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const made = typeof args.kind === 'string' ? CREATE_KINDS[args.kind] : undefined;
  if (!made) return refused(`kind must be one of ${Object.keys(CREATE_KINDS).join(', ')}.`);
  const spec = allowedSpec(ctx, appOfKind(made.kind));
  if (!spec) return notAllowed(ctx, appOfKind(made.kind)!);
  const template =
    typeof args.template === 'string' && args.template ? args.template : made.template;
  const theme = typeof args.theme === 'string' && args.theme ? args.theme : undefined;
  // What this kind does not take is refused by name, as style_item refuses it, not dropped: the item came out
  // without the look asked for.
  if (spec.kind === 'person' && (theme || args.style || args.font))
    return refused(
      'A person is made without a theme, style or font: leave them out, then change their colour or backdrop with style_person.',
    );
  const hasLook = spec.kind === 'doc' || spec.kind === 'diagram';
  const lookAsked = (['style', 'font'] as const).filter(
    (k) => typeof args[k] === 'string' && args[k],
  );
  if (!hasLook && lookAsked.length)
    return refused(
      `${lookAsked.map((k) => `"${k}"`).join(' and ')} ${lookAsked.length > 1 ? 'are' : 'is'} a doc’s or a diagram’s only: ` +
        `leave ${lookAsked.length > 1 ? 'them' : 'it'} out${spec.kind === 'knowledgebase' ? '' : ', and give a theme instead'}` +
        `, or set the look after with style_item.`,
    );
  if (spec.kind === 'knowledgebase' && theme)
    return refused(
      'A knowledgebase is made without a theme: leave "theme" out, then give it one with style_item.',
    );
  // A doc's or a diagram's look, as their create tools take it; no other app has one.
  const look = hasLook
    ? {
        ...(typeof args.style === 'string' && args.style ? { style: args.style } : {}),
        ...(typeof args.font === 'string' && args.font ? { font: args.font } : {}),
      }
    : {};
  // Where it goes, which the app's own create tool finds (@liveworkspace/agent-verbs/places).
  const place = {
    ...(typeof args.folder === 'string' && args.folder ? { folder: args.folder } : {}),
    ...(typeof args.space === 'string' && args.space ? { space: args.space } : {}),
  };
  const appArgs: Record<string, unknown> =
    spec.kind === 'person'
      ? // What someone starts with is a rhythm and a few reminders (list_person_starters), not a tab.
        { name: args.name, ...(template ? { starter: template } : {}), ...place }
      : spec.kind === 'knowledgebase'
        ? { name: args.name, ...(template ? { template } : {}), ...place }
        : {
            name: args.name,
            // An app makes nothing without a tab: a blank one when no template is named.
            tabs: [template ? { template } : { elements: [] }],
            ...(theme ? { theme } : {}),
            ...look,
            ...place,
          };
  const result = await ctx.call(spec, spec.core.create, appArgs);
  if (result.isError) return inCoreWords(ctx, spec, result);
  return withRef(spec, result);
}

// An answer about one item, with its ref added where the answer names the item's id.
function withRef(spec: AppSpec, result: ToolResult): ToolResult {
  const structured = result.structuredContent ?? parseText(result);
  const id = structured?.[spec.idParam] ?? structured?.id;
  if (!structured || typeof id !== 'string') return result;
  const value = { ref: refOf(spec, id), ...structured };
  return { ...textResult(value), structuredContent: value };
}

async function listAppTools(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const kind = typeof args.kind === 'string' ? args.kind : '';
  const known = appOfKind(kind);
  const spec = allowedSpec(ctx, known);
  if (!spec)
    return known ? notAllowed(ctx, known) : refused(`kind must be one of ${KINDS.join(', ')}.`);
  const catalogue = await ctx.catalogue(spec);
  const asked = Array.isArray(args.tools) ? args.tools.filter((t) => typeof t === 'string') : [];
  if (asked.length === 0) {
    const tools = catalogue.tools.map((t) => ({
      name: t.name,
      does: firstSentence(t.description ?? ''),
      readOnly: isReadOnly(t),
    }));
    // The app's own guidance, as its MCP gives every client; a failure to read it leaves it out.
    const guide = ctx.guide
      ? await ctx.guide(spec).catch((err: unknown) => {
          if (err instanceof TokenRefused) throw err;
          return '';
        })
      : '';
    const value = {
      kind: spec.kind,
      app: spec.app,
      ...(guide ? { guide } : {}),
      tools,
      next: 'list_app_tools with tools: [names] for their input schemas, then read_with_app_tool (readOnly) or change_with_app_tool.',
    };
    return { ...textResult(value), structuredContent: value };
  }
  const found = catalogue.tools.filter((t) => asked.includes(t.name));
  const unknown = asked.filter((name) => !found.some((t) => t.name === name));
  const value = {
    kind: spec.kind,
    tools: found.map((t) => ({
      name: t.name,
      description: t.description,
      readOnly: isReadOnly(t),
      inputSchema: t.inputSchema,
    })),
    ...(unknown.length
      ? {
          unknown,
          // A guessed name still finds its tool in this one call: every name this kind has.
          available: catalogue.tools.map((t) => ({ name: t.name, readOnly: isReadOnly(t) })),
        }
      : {}),
  };
  return { ...textResult(value), structuredContent: value };
}

/**
 * The core verbs, with list_app_tools naming every editing tool each kind has (read-only ones apart), so an assistant
 * can ask for the schemas it needs in one call rather than listing the names first. Without catalogues: as they are.
 */
export function coreToolsWith(catalogues: readonly AppCatalogue[]): ListedTool[] {
  if (catalogues.length === 0) return [...CORE_TOOLS];
  const lines = catalogues.map((c) => {
    const reads = c.tools.filter(isReadOnly).map((t) => t.name);
    const changes = c.tools.filter((t) => !isReadOnly(t)).map((t) => t.name);
    return `${c.spec.kind}: reads ${reads.join(', ')}; changes ${changes.join(', ')}.`;
  });
  return CORE_TOOLS.map((tool) =>
    tool.name === 'list_app_tools'
      ? {
          ...tool,
          description: `${tool.description} Each kind’s tools, to name in tools:\n${lines.join('\n')}`,
        }
      : tool,
  );
}

// The item an editing tool works on, said as the app wants it: a ref (on the verb, in the arguments, or under the
// kind's own name) becomes the tool's id argument, and a ref given as that id loses its "<kind>:" prefix.
function withAppId(
  spec: AppSpec,
  tool: ListedTool,
  given: Record<string, unknown>,
  ref: unknown,
): Record<string, unknown> {
  const properties =
    (tool.inputSchema as { properties?: Record<string, unknown> }).properties ?? {};
  if (!(spec.idParam in properties)) return given;
  const args = { ...given };
  const current = args[spec.idParam];
  const asRef = (value: unknown) => {
    // An address is the app tool's to open, and to refuse when it is another app's.
    if (isAddress(value)) return value.trim();
    const parsed = parseRef(value);
    return parsed && parsed.spec.app === spec.app ? parsed.id : null;
  };
  if (typeof current === 'string') {
    const id = asRef(current);
    if (id) args[spec.idParam] = id;
    return args;
  }
  for (const key of ['ref', spec.kind, 'id']) {
    const value = args[key];
    if (typeof value !== 'string' || key in properties) continue;
    args[spec.idParam] = asRef(value) ?? value;
    delete args[key];
    return args;
  }
  const id = asRef(ref);
  if (id) args[spec.idParam] = id;
  return args;
}

// What a tool does, in a line: its description's first sentence after the "For a ..." opening.
function firstSentence(description: string): string {
  const body = description.replace(/^For [^.]*\(\w+\)\.\s*/, '');
  const end = body.search(/[.!?](\s|$)/);
  const sentence = end === -1 ? body : body.slice(0, end + 1);
  return sentence.length > 200 ? `${cutText(sentence, 199)}…` : sentence;
}

/** Which app an editing tool's name belongs to, among the allowed apps. */
export async function appOfTool(
  ctx: CoreContext,
  name: string,
): Promise<{ spec: AppSpec; appTool: string; readOnly: boolean; tool: ListedTool } | null> {
  for (const spec of ctx.allowed) {
    // An app that can't be reached has no tools to find; the others are still looked through.
    const catalogue = await ctx.catalogue(spec).catch((err: unknown) => {
      if (err instanceof TokenRefused) throw err;
      return null;
    });
    const appTool = catalogue?.toApp.get(name);
    const listed = catalogue?.tools.find((t) => t.name === name);
    if (appTool && listed) return { spec, appTool, readOnly: isReadOnly(listed), tool: listed };
  }
  return null;
}

/** Whether an app tool only reads, as its own annotations say. */
function isReadOnly(tool: ListedTool): boolean {
  return tool.annotations?.readOnlyHint === true;
}

async function callEditingTool(
  ctx: CoreContext,
  verb: 'read_with_app_tool' | 'change_with_app_tool',
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const name = typeof args.tool === 'string' ? args.tool : '';
  if (CORE_NAMES.has(name)) return refused(`${name} is a core tool: call it directly.`);
  const found = await appOfTool(ctx, name);
  if (!found) {
    // A tool an app no longer has is refused in the app's words (a site has one tab), not as an unknown name.
    const retired = await retiredToolRefusal(ctx.allowed, ctx.catalogue, name);
    if (retired) return retired;
    // The tool may be one of an app out of reach, so each of those is named with why.
    const outOfReach = APPS.filter((spec) => !allowedSpec(ctx, spec)).map(
      (spec) => ` ${refusalWords(spec, ctx.notOffered)}`,
    );
    const leftOut = ctx.leftOut?.();
    return refused(
      `No tool named "${name}" here. list_app_tools lists each kind’s tools.${outOfReach.join('')}` +
        (leftOut ? ` ${leftOut}` : ''),
    );
  }
  // Reading and changing never share a tool (Claude's connector directory refuses one that does both).
  const readOnly = found.readOnly;
  if (verb === 'read_with_app_tool' && !readOnly)
    return refused(`${name} changes something: call it through change_with_app_tool.`);
  if (verb === 'change_with_app_tool' && readOnly)
    return refused(`${name} only reads: call it through read_with_app_tool.`);
  const toolArgs = toolArguments(args.arguments);
  if (!toolArgs)
    return refused(
      'arguments must be an object of the tool’s arguments, as its input schema says (list_app_tools with tools: [name]).',
    );
  return ctx.call(found.spec, found.appTool, withAppId(found.spec, found.tool, toolArgs, args.ref));
}

/**
 * A core verb's refusal in this server's words: the app's tools it names for what a core verb does (`restore_doc`,
 * `find_docs`) become that verb, so an assistant is pointed at the tool it just used the family of. Quoted words
 * (a name someone gave) stay; an answer that is not a refusal is as the app gave it.
 */
async function inCoreWords(
  ctx: CoreContext,
  spec: AppSpec,
  result: ToolResult,
): Promise<ToolResult> {
  if (!result.isError) return result;
  const catalogue = await ctx.catalogue(spec).catch((err: unknown) => {
    if (err instanceof TokenRefused) throw err;
    return null;
  });
  if (!catalogue) return result;
  const here = new Map([...catalogue.toApp].map(([name, own]) => [own, name]));
  const core: [string | null, string][] = [
    [spec.core.find, 'find_items'],
    [spec.core.listTrash, 'find_items'],
    [spec.core.create, 'create_item'],
    [spec.core.share, 'share_item'],
    [spec.core.rename, 'rename_item'],
    [spec.core.trash, 'trash_item'],
    [spec.core.restore, 'restore_item'],
    [spec.core.style, 'style_item'],
  ];
  const renames = new Map<string, string>();
  for (const [own, verb] of core) {
    if (own === null) continue;
    renames.set(own, verb);
    const name = here.get(own);
    if (name) renames.set(name, verb);
  }
  const rewrite = nameRewriter(renames);
  return {
    ...result,
    content: result.content.map((part) =>
      part.type === 'text' && typeof part.text === 'string'
        ? { ...part, text: rewriteUnquoted(part.text, rewrite) }
        : part,
    ),
  };
}

/** Runs a core verb; null when the name is not one. */
export async function runCore(
  ctx: CoreContext,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolResult | null> {
  // A key the verb does not take is refused, naming the one it most likely meant, never dropped: style_item given
  // "tabId" (its field is "tab") restyled every tab (mcp.md "Unknown arguments refused").
  const verb = CORE_TOOLS.find((t) => t.name === name);
  const known = Object.keys(
    (verb?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties ?? {},
  );
  const stray = verb ? unknownKeyRefusal(args, known) : null;
  if (stray) return refused(stray);
  switch (name) {
    case 'find_items':
      return findItems(ctx, args);
    case 'create_item':
      return createItem(ctx, args);
    case 'list_app_tools':
      return listAppTools(ctx, args);
    case 'read_with_app_tool':
    case 'change_with_app_tool':
      return callEditingTool(ctx, name, args);
    case 'list_folders':
      return listFolders(ctx, args);
    case 'move_item':
      return moveItem(ctx, args);
    case 'view_image':
      return viewImage(ctx, args);
    case 'read_item':
    case 'share_item':
    case 'rename_item':
    case 'trash_item':
    case 'style_item':
    case 'restore_item': {
      const target = byRef(ctx, args);
      if ('error' in target) return target.error!;
      const { spec, id } = target as { spec: AppSpec; id: string };
      return inCoreWords(ctx, spec, await coreCall(ctx, name, spec, id, args));
    }
    default:
      return null;
  }
}

const STYLE_FIELDS = ['theme', 'font', 'finish', 'style'] as const;

// style_item as the app's own style tool: a knowledgebase has one look and no finish, only a doc or diagram takes a
// whole look.
function styleCall(
  ctx: CoreContext,
  spec: AppSpec,
  idArg: Record<string, string>,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const given = Object.fromEntries(
    STYLE_FIELDS.filter((k) => typeof args[k] === 'string').map((k) => [k, args[k]]),
  );
  const refuse = (text: string) =>
    Promise.resolve({ content: [{ type: 'text' as const, text }], isError: true });
  if (Object.keys(given).length === 0)
    return refuse('Give at least one of theme, font, finish and style.');
  if (!spec.core.style)
    return refuse(
      'A person has a colour and a backdrop, not a theme: change them with style_person (change_with_app_tool).',
    );
  if (given.style !== undefined && spec.kind !== 'doc' && spec.kind !== 'diagram')
    return refuse(
      '"style" (a whole look) is a doc’s or a diagram’s: give a theme, font or finish instead.',
    );
  if (spec.kind === 'knowledgebase' && (given.finish !== undefined || typeof args.tab === 'string'))
    return refuse(
      'A knowledgebase has one look and no finish: give its theme or font (style_knowledgebase, by list_app_tools, takes its sizes too).',
    );
  return ctx.call(spec, spec.core.style, {
    ...idArg,
    ...(typeof args.tab === 'string' ? { tabId: args.tab } : {}),
    ...given,
  });
}

// One of the verbs on a single item, as its app's own tool.
function coreCall(
  ctx: CoreContext,
  name: string,
  spec: AppSpec,
  id: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const idArg = { [spec.idParam]: id };
  if (name === 'read_item') {
    if (typeof args.tabId === 'string' && spec.kind === 'person')
      return Promise.resolve(refused('A person has no tabs: leave "tabId" out.'));
    // A knowledgebase's read is its page tree: a page asked for by its tabId is read_knowledge_page's, refused here
    // rather than answered with the whole tree.
    if (typeof args.tabId === 'string' && spec.kind === 'knowledgebase')
      return Promise.resolve(
        refused(
          'read_item reads a knowledgebase’s page tree, not one page: leave "tabId" out, or read the page with read_knowledge_page (read_with_app_tool).',
        ),
      );
    return ctx.call(spec, spec.core.read, {
      ...idArg,
      ...(typeof args.tabId === 'string' ? { tabId: args.tabId } : {}),
    });
  }
  if (name === 'share_item') {
    // Everything in the item becomes readable by whoever has the link, so its app leaves that to a human.
    if (!spec.core.share)
      return Promise.resolve(
        refused(
          `Only a human shares a ${spec.itemNoun}: ask the person you work for to do it in ${spec.app}.`,
        ),
      );
    return ctx.call(spec, spec.core.share, {
      ...idArg,
      ...(typeof args.role === 'string' ? { role: args.role } : {}),
      ...(typeof args.expiry === 'string' ? { expiry: args.expiry } : {}),
    });
  }
  if (name === 'rename_item')
    return ctx.call(spec, spec.core.rename, { ...idArg, name: args.name });
  if (name === 'trash_item') return ctx.call(spec, spec.core.trash, idArg);
  if (name === 'style_item') return styleCall(ctx, spec, idArg, args);
  return ctx.call(spec, spec.core.restore, idArg);
}

export { APPS };
