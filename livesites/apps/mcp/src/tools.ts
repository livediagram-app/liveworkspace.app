// The MCP tools (docs/specs/015-api/mcp-server.md §4). Each is a thin wrapper over the api worker
// plus the shared site helpers: no business logic the editor doesn't already own. The
// shared result / auth plumbing lives in tool-helpers.ts.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { SiteResponse, ShareLinkResponse } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { buildBlankTab } from '@livesites/templates';
import {
  siteOfStart,
  siteStartName,
  siteStartOf,
  siteTemplateCatalogue,
  unknownSiteTemplateText,
} from '@livesites/templates/site';
import {
  DEFAULT_MCP_SHARE_LEVEL,
  restorableDaysOf,
  creationIntentOf,
  type LiveDoc,
  type TrashedSite,
} from '@livesites/api-schema';
import { filingFor, type PlaceAsked } from '@liveworkspace/mcp-kit/created-folder';
import { createdTabRev } from '@liveworkspace/mcp-kit/app-view-step';
import { ApiError, apiFetch, apiJson, clientFor, reportApiFailure } from './api';
import { readSiteItem } from './read-site';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { deleteRefusal, namedDeleteRefusal, searchSites } from '@livesites/agent-verbs';
import {
  deepLink,
  errorResult,
  requireToken,
  shareUrl,
  textResult,
  type Extra,
} from './tool-helpers';
import { searchIcons } from '@liveworkspace/icons/search';
import { imageResult } from './image-result';
import { registerImageTools } from './image-tools';
import { registerTool } from './tool-annotations';
import { registerArchiveTools } from './archive-tools';
import { registerThreadTools } from './thread-tools';
import { registerRuleTools } from './rule-tools';
import {
  createSiteTab,
  mcpCreateSite,
  mcpDeleteSite,
  mcpFindSites,
  mcpListTemplates,
  mcpListTrash,
  mcpReadSite,
  mcpRenameSite,
  mcpRestoreSite,
  mcpSearchIcons,
  mcpShareSite,
} from '@livesites/agent-verbs/mcp';
import { registerSiteTools, siteRefusalText } from './site-tools';
import { changeSiteTab } from '@livesites/agent-verbs';
import { registerStyleTools } from './style-tools';
import { registerViewTool, VIEW_TOOL_META } from './view-tab';
import { getTab } from './get-tab';

export function registerTools(server: McpServer, env: Env): void {
  // A site's model, its pages, sections, theme and publishing (docs/specs/015-api/mcp-server.md §4.9h).
  registerSiteTools(server, env);
  // The user's image gallery, for a site's pictures (docs/specs/015-api/mcp-server.md §4.5b).
  registerImageTools(server, env);
  registerTool(server, env, mcpFindSites, async (args, extra) => {
    const token = requireToken(extra);
    // Personal + team shared libraries (docs/specs/013-workspace/team-shared-sites.md): a site filed into a
    // team leaves the personal list, so both are searched, at the index in one
    // request (@liveworkspace/agent-verbs/find `searchFiles`).
    const found = await searchSites(clientFor(env, token), args.query, args.limit ?? 20, {
      archived: args.archived,
      archivedIn: args.archivedIn,
      shared: args.shared,
    });
    const matched = found.map((d) => ({ ...d, url: deepLink(env, d.id) }));
    return textResult({ count: matched.length, sites: matched });
  });

  registerTool(
    server,
    env,
    mcpReadSite,
    async (args, extra) => readSiteItem(env, requireToken(extra as Extra), args),
    VIEW_TOOL_META,
  );

  registerTool(server, env, mcpListTemplates, async (_args, extra) => {
    requireToken(extra);
    return textResult(siteTemplateCatalogue());
  });

  // The icon catalogue is bundled, so a search needs no api call (docs/specs/015-api/mcp-server.md §4.5a).
  registerTool(server, env, mcpSearchIcons, async (args, extra) => {
    requireToken(extra);
    return textResult(searchIcons(args.query, args.limit ?? 20));
  });

  registerTool(
    server,
    env,
    mcpCreateSite,
    async (args, extra) => {
      const token = requireToken(extra);
      // A website (docs/specs/024-agents/site-for-agents.md "Make"): one tab, its site started as Start a Site does.
      if (args.site) return createSite(env, token, args.name, args.site, args.markUsed, args);
      // Accept either `tabs` (preferred) or a single `tab` alias, checked here against the tab shape.
      const single = args.tabs || args.tab === undefined ? null : createSiteTab.safeParse(args.tab);
      if (single && !single.success)
        return errorResult(
          `"tab": ${single.error.issues.map((i) => `${i.path.join('.') || 'tab'}: ${i.message}`).join('; ')}. ` +
            'Pass "tabs": [{ name, template }].',
        );
      const given = args.tabs?.[0] ?? single?.data ?? {};
      // A template makes a site (docs/specs/030-site/section-library.md "The fork's template kinds"): a site
      // template's id its site, one of the fork's kinds the site it maps to or the Blank Site. Without one the tab has
      // no site yet: change_site's start begins it.
      const start = given.template ? siteStartOf(given.template) : null;
      // A template tab is named after its site unless named; any other unnamed tab is "Tab 1".
      const tabName = given.name?.trim() || (start ? siteStartName(start, args.name) : 'Tab 1');
      if (given.template && !start)
        return errorResult(`Tab "${tabName}": ${unknownSiteTemplateText(given.template)}`);
      const tab: Tab = {
        ...buildBlankTab(crypto.randomUUID(), tabName, given.theme ?? args.theme),
        ...(start ? { site: siteOfStart(start, tabName) } : {}),
        ...(args.finish ? { finish: args.finish } : {}),
      };
      const filing = await filingFor(clientFor(env, token), args, 'create_site');
      const id = crypto.randomUUID();
      // Tag the site as made by AI (docs/specs/013-workspace/folders.md): the Explorer's Made by AI
      // filter and badge read source != null, wherever the site is filed.
      // The creation intent (docs/specs/013-workspace/default-folders.md): with no folder named, the
      // server files the site in the user's default folder for it, when they have one.
      const intent = creationIntentOf(tab);
      const { site: created } = await apiJson<{ site?: LiveDoc }>(env, token, '/sites', {
        method: 'POST',
        // markUsed only when the model gave one: absent, the making counts (the api's default).
        body: JSON.stringify({
          id,
          name: args.name,
          tabs: [tab],
          source: 'mcp',
          ...filing.body,
          intent,
          ...(args.markUsed !== undefined ? { markUsed: args.markUsed } : {}),
        }),
      }).catch(filing.refused);
      return imageResult(
        {
          id,
          siteId: id,
          name: args.name,
          tabCount: 1,
          tabIds: [tab.id],
          ...(await createdTabRev(tab, () => getTab(env, token, id, tab.id))),
          folder: await filing.label(created),
          url: deepLink(env, id),
        },
        tab,
        { env, token },
      );
    },
    VIEW_TOOL_META,
  );

  registerStyleTools(server, env);

  registerTool(server, env, mcpShareSite, async (args, extra) => {
    const token = requireToken(extra);
    // Default to Participant (docs/specs/013-workspace/share-roles.md): people take part without reshaping the
    // design, and an automated share never silently grants edit. The api's own default is edit, so the role is
    // always sent.
    const role = args.role ?? DEFAULT_MCP_SHARE_LEVEL;
    const { link, signIn } = await apiJson<
      ShareLinkResponse & { signIn?: { requireAccount: boolean; domains: string[] } }
    >(env, token, `/sites/${encodeURIComponent(args.siteId)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role,
        expiry: args.expiry ?? 'never',
        // The item's sign-in rule, set before the link (only when asked: omitted leaves it as it is).
        ...(args.requireSignIn !== undefined ? { requireSignIn: args.requireSignIn } : {}),
        ...(args.domains !== undefined ? { domains: args.domains } : {}),
      }),
    });
    return textResult({
      url: shareUrl(env, link.code),
      role: link.role,
      expiresAt: link.expiresAt,
      ...(signIn ? { signIn } : {}),
      siteItemUrl: deepLink(env, args.siteId),
    });
  });

  registerTool(server, env, mcpRenameSite, async (args, extra) => {
    const token = requireToken(extra);
    const { site: liveDoc } = await apiJson<SiteResponse>(
      env,
      token,
      `/sites/${encodeURIComponent(args.siteId)}`,
      { method: 'PUT', body: JSON.stringify({ name: args.name }) },
    );
    return textResult({
      renamed: 'site',
      id: liveDoc.id,
      name: liveDoc.name,
      url: deepLink(env, liveDoc.id),
    });
  });

  registerTool(server, env, mcpDeleteSite, async (args, extra) => {
    const token = requireToken(extra);
    // A whole site only ever goes to the Trash (docs/specs/013-workspace/trash.md):
    // a permanent delete is the REST API's, never an AI tool's. A site's one tab goes only with it (§4.3a).
    const path = `/sites/${encodeURIComponent(args.siteId)}`;
    // DELETE returns 204 with no body, so use apiFetch (apiJson would choke
    // parsing an empty response) and surface a clear message on failure.
    const res = await apiFetch(env, token, path, { method: 'DELETE' });
    if (!res.ok) {
      // A 5xx is a real failure worth surfacing on the Exceptions dashboard;
      // a 4xx (bad id) is model-correctable and not reported.
      if (res.status >= 500) reportApiFailure(env, `Http${res.status}`);
      // A refusal the api names (an archived livesites item, a read-only token) is worded as every other tool words it,
      // never as the last tab's 409 or a plain 403.
      const named = await namedDeleteRefusal(res);
      if (named) throw named;
      return errorResult(`Could not delete (${res.status}). ${deleteRefusal(res.status, false)}`);
    }
    return textResult({
      deleted: 'site',
      siteId: args.siteId,
      trashed: true,
      // The days its space's tier gives it, from the delete door's X-Trash-Purge-At (Work Tracker 1582).
      restorableForDays: restorableDaysOf(res.headers),
    });
  });

  // The Trash (docs/specs/013-workspace/trash.md, docs/specs/015-api/mcp-server.md §4.9):
  // what delete_site put there, and the way back. Same authorisation as
  // GET /api/trash and POST /api/trash/<id>/restore: the user's personal Trash
  // and every team Trash they have joined.
  registerTool(server, env, mcpListTrash, async (_args, extra) => {
    const token = requireToken(extra);
    const { trash } = await apiJson<{ trash?: TrashedSite[] }>(env, token, '/trash');
    return textResult({
      trash: (trash ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        library: t.teamName ?? (t.teamId ? 'team' : 'personal'),
        reason: t.reason,
        deletedAt: new Date(t.trashedAt).toISOString(),
        purgeAt: new Date(t.purgeAt).toISOString(),
      })),
    });
  });

  // Archived (docs/specs/015-api/mcp-server.md "Archived"): archive_site and unarchive_site.
  registerArchiveTools(server, env);

  registerTool(server, env, mcpRestoreSite, async (args, extra) => {
    const token = requireToken(extra);
    try {
      const { site: liveDoc } = await apiJson<{
        site?: { id: string; name: string } | null;
      }>(env, token, `/trash/${encodeURIComponent(args.siteId)}/restore`, { method: 'POST' });
      return textResult({
        restored: 'site',
        id: liveDoc?.id ?? args.siteId,
        name: liveDoc?.name ?? null,
        url: deepLink(env, liveDoc?.id ?? args.siteId),
      });
    } catch (err) {
      // Live, not in the Trash: nothing was restored, and the model hears so rather than "restored".
      if (err instanceof ApiError && err.status === 409) {
        return errorResult(
          'That site is not in the Trash, so nothing was restored: it is already live.',
        );
      }
      // Not in the Trash, or not the user's to restore: model-correctable.
      if (err instanceof ApiError && err.status === 404) {
        return errorResult(
          'That site is not in the Trash, or is not yours to restore. Check the id with list_trash.',
        );
      }
      throw err;
    }
  });

  // Comment threads (docs/specs/015-api/mcp-server.md "Comment threads"): list_threads and change_threads.
  registerThreadTools(server, env);

  // Automations rules (docs/specs/013-workspace/automations.md "Agents"): list_rules and change_rules.
  registerRuleTools(server, env);

  // The interactive view's own call (docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)").
  registerViewTool(server, env);
}

// create_site with `site`: a new item of one tab, then change_site's start on it (a template, blank, or described),
// so a site is made the one way the editor's Start a Site makes it.
async function createSite(
  env: Env,
  token: string,
  name: string,
  site: { template?: string; blank?: true; describe?: string },
  markUsed: boolean | undefined,
  at: PlaceAsked,
) {
  const ways = [site.template !== undefined, site.blank === true, site.describe !== undefined];
  if (ways.filter(Boolean).length !== 1)
    return errorResult('site takes one of template, blank or describe.');
  const filing = await filingFor(clientFor(env, token), at, 'create_site');
  const id = crypto.randomUUID();
  const tab = buildBlankTab(crypto.randomUUID(), 'Site');
  const { site: created } = await apiJson<{ site?: LiveDoc }>(env, token, '/sites', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name,
      tabs: [tab],
      source: 'mcp',
      ...filing.body,
      intent: creationIntentOf(tab),
      ...(markUsed !== undefined ? { markUsed } : {}),
    }),
  }).catch(filing.refused);
  const api = clientFor(env, token);
  const done = await changeSiteTab(api, id, tab.id, [{ op: 'start', ...site, name }], 'mcp');
  if (!done.ok)
    return errorResult(
      `The site was made (${id}), but starting it was refused: ${siteRefusalText(done)} Start it with change_site.`,
    );
  return textResult({
    id,
    siteId: id,
    name,
    tabCount: 1,
    tabIds: [tab.id],
    folder: await filing.label(created),
    rev: done.tab.rev,
    url: deepLink(env, id),
    site: { lines: [...done.lines, ...done.checks], pages: done.pages },
  });
}
