// The interactive view (docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)"): the `ui://` page the tools
// link, view_tab, the call the page makes through the host to draw one page of a tab, and view_live, the view-only room
// ticket it follows the site with ("Live updates"). The page holds no lasting credential: every call is the user's
// own token through the api's gates, a ticket lapses in minutes and only watches, and no share link is minted.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  appOnlyToolMeta,
  registerViewResource,
  socketOriginOf,
  toolUiMeta,
} from '@liveworkspace/mcp-kit/app-view';
import {
  roomSocketUrl,
  viewLiveResult,
  viewTicketPath,
  type ViewTicket,
} from '@liveworkspace/mcp-kit/app-view-live';
import {
  canvasViewResult,
  clickableBoxes,
  pageOrFirst,
  viewBoxOf,
  viewPagesOf,
} from '@liveworkspace/mcp-kit/app-view-tab';
import {
  earlierStepResult,
  laterStepPath,
  laterStepSince,
  type StepChangeset,
} from '@liveworkspace/mcp-kit/app-view-step';
import { VIEW_PICTURE_LIMITS } from '@liveworkspace/mcp-kit/preview-budget';
import {
  computeRefs,
  laidOutPagesOf,
  visibleLayerElements,
  type LaidOutPage,
  type Tab,
} from '@livesites/design';
import { mcpViewLive, mcpViewTab } from '@livesites/agent-verbs/mcp';
import { apiJson } from './api';
import { tabSvg } from './image-result';
import { siteSvg } from './site-picture';
import { registerTool } from './tool-annotations';
import {
  appBase,
  deepLink,
  errorResult,
  loadTab,
  requireToken,
  type ToolResult,
} from './tool-helpers';

export const VIEW_URI = 'ui://livesites/view.html';

// The `_meta` the tools that draw or read a tab carry to link the view (tools.ts, tab-tools.ts, pages-tools.ts).
export const VIEW_TOOL_META = toolUiMeta(VIEW_URI);

// What one page of a tab offers the view: the page to draw (none for a tab not in Pages, which draws whole), the
// pages for the pager, and the elements a click can open (those drawn on the page, its hidden layers left out).
export function pageView(tab: Tab, pageId?: string) {
  const laid = laidOutPagesOf(tab);
  const page: LaidOutPage | undefined = pageOrFirst(laid, pageId);
  const refs = computeRefs(tab.elements.map((el) => el.id));
  const drawn = visibleLayerElements(tab.elements, tab.layers);
  const elements = clickableBoxes(drawn, (id) => refs.refOf(id), page?.rect);
  // Only the shown page's pictures are embedded: the elements reaching onto it.
  const onPage = new Set(elements.map((e) => e.id));
  const pictures = { ...tab, elements: tab.elements.filter((el) => onPage.has(el.id)) };
  return { page, pages: viewPagesOf(laid), elements, pictures };
}

export async function viewTab(
  env: Env,
  token: string,
  args: { siteId: string; tabId?: string; pageId?: string; rev?: number; held?: boolean },
): Promise<ToolResult> {
  const loaded = await loadTab(env, token, args.siteId, args.tabId);
  if (!loaded) return errorResult('That site has no tabs.');
  const { site: siteItem, tab } = loaded;
  // One live view: a view that names its own step hears whether an agent changed the tab after it, and one holding
  // that step's picture gets no drawing.
  const superseded = await laterStepSince(
    () =>
      apiJson<{ changesets?: StepChangeset[] }>(
        env,
        token,
        laterStepPath('sites', args.siteId, tab.id),
      ),
    args.rev,
  );
  if (superseded && args.held)
    return earlierStepResult({
      siteId: args.siteId,
      tabId: tab.id,
      name: tab.name,
      url: deepLink(env, args.siteId),
      rev: tab.rev,
      pageId: null,
      pages: [],
    });
  if (tab.site) return viewSitePage(env, token, { ...args, tab }, siteItem.tabs, superseded);
  const { page, pages, elements, pictures } = pageView(tab, args.pageId);
  const { svg } = await tabSvg(tab, { env, token, siteId: args.siteId }, page, {
    limits: VIEW_PICTURE_LIMITS,
    pictures,
  });
  return canvasViewResult({
    siteId: args.siteId,
    tabId: tab.id,
    name: tab.name,
    tabs: siteItem.tabs.map((t) => ({ id: t.id, name: t.name })),
    pageId: page?.id ?? null,
    pages,
    svg,
    viewBox: viewBoxOf(svg),
    elements,
    url: deepLink(env, args.siteId),
    rev: tab.rev,
    ...(superseded ? { superseded } : {}),
  });
}

// What the text beside a site's drawing says: the view shows it to the person, and only a PNG reaches the assistant.
export const SEE_SITE_NOTE =
  'The view is for the person: to see the page yourself, call read_site with image: true (page, ref and breakpoint choose what).';

// One page of a site in the view (docs/specs/030-site/site-picture.md): its pages in the pager, the shown one drawn by
// the api at Desktop. A site has no elements to click.
async function viewSitePage(
  env: Env,
  token: string,
  args: { siteId: string; pageId?: string; tab: Tab & { rev: number } },
  tabs: readonly { id: string; name: string }[],
  superseded: Awaited<ReturnType<typeof laterStepSince>>,
): Promise<ToolResult> {
  const { tab } = args;
  const pages = tab.site!.pages.map((p) => ({ id: p.id, name: p.title }));
  const page = pageOrFirst(pages, args.pageId);
  const drawn = await siteSvg(
    env,
    token,
    { siteId: args.siteId, tabId: tab.id },
    { ...(page ? { page: page.id } : {}), for: 'view' },
  );
  if ('why' in drawn) return errorResult(`No picture: ${drawn.why}`);
  const result = canvasViewResult({
    siteId: args.siteId,
    tabId: tab.id,
    name: tab.name,
    tabs: tabs.map((t) => ({ id: t.id, name: t.name })),
    pageId: page?.id ?? null,
    pages,
    svg: drawn.svg,
    viewBox: viewBoxOf(drawn.svg),
    elements: [],
    url: deepLink(env, args.siteId),
    rev: tab.rev,
    ...(superseded ? { superseded } : {}),
  });
  return { ...result, content: [...result.content, { type: 'text', text: SEE_SITE_NOTE }] };
}

// view_live: a view-only ticket into the site's room, minted for the token's owner (`?cap=view`), so the view never
// holds the owner's grant and a read-only token may follow too ("Live updates"). The shared answer keeps the ticket
// out of the text line and the logs.
export async function viewLive(
  env: Env,
  token: string,
  args: { siteId: string },
): Promise<ToolResult> {
  const id = args.siteId;
  const answer = await apiJson<ViewTicket>(env, token, viewTicketPath('sites', id), {
    method: 'POST',
  });
  return viewLiveResult({
    idKey: 'siteId',
    id,
    url: roomSocketUrl(appBase(env), 'sites', id),
    answer,
  });
}

// The page, listed on the server beside the schema resource (server.ts). Its CSP allows the one socket the view
// opens: the editor host's room ("Live updates").
export function registerViewPage(server: McpServer, env: Pick<Env, 'CONSENT_BASE_URL'>): void {
  registerViewResource(server, {
    uri: VIEW_URI,
    app: 'livesites',
    title: 'livesites view',
    connectDomains: [socketOriginOf(appBase(env))],
    viewer: { idKey: 'siteId', word: 'site' },
  });
}

// view_tab and view_live, registered last of the tools (tools.ts), as the catalogue orders them.
export function registerViewTool(server: McpServer, env: Env): void {
  registerTool(
    server,
    env,
    mcpViewTab,
    async (args, extra) => viewTab(env, requireToken(extra), args),
    appOnlyToolMeta(),
  );
  registerTool(
    server,
    env,
    mcpViewLive,
    async (args, extra) => viewLive(env, requireToken(extra), args),
    appOnlyToolMeta(),
  );
}
