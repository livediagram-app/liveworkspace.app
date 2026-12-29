// update_design (docs/specs/015-api/mcp-server.md §4.4): a tab's elements changed by replace, ops or edits, one
// changeset the api applies and relays. registerTools (tools.ts) calls registerTabTools in its place, so the tools list
// in the same order. No add_tab: a site has one tab (§4.3a, retired-tools.ts).

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ChangesetRequest, TabResponse } from '@livesites/api-schema';
import { contentOrigin } from '@livesites/design';
import { apiJson } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { afterChanged } from '@liveworkspace/mcp-kit/tool-result';
import { deepLink, errorResult, loadTab, requireToken } from './tool-helpers';
import { lintLineOf, lintReportsOf, lintTextOf } from './lint-summary';
import { idsOf, resolveArrowEnds } from './arrow-ends';
import { elementsIssue } from './element-values';
import { packFreehandPoints } from './freehand-points';
import { imageResult } from './image-result';
import { imageIdIssue } from './image-tools';
import {
  baseFor,
  changesetErrorText,
  editsBase,
  isChangesetRefusal,
  mcpOpsToEditOperations,
  mcpResultText,
  replaceBodyFrom,
  submitChangeset,
} from './changeset-client';
import { registerTool } from './tool-annotations';
import { VIEW_TOOL_META } from './view-tab';
import { mcpUpdateDesign } from '@livesites/agent-verbs/mcp';

export function registerTabTools(server: McpServer, env: Env): void {
  registerTool(
    server,
    env,
    mcpUpdateDesign,
    async (args, extra) => {
      const token = requireToken(extra);
      const loaded = await loadTab(env, token, args.designId, args.tabId);
      if (!loaded) return errorResult('That site has no tabs.');
      const { tab } = loaded;
      // An imageId names a picture in the caller's gallery, or one the tab holds (docs/specs/009-elements/images.md "Agents").
      const imageIssue = await imageIdIssue(env, token, args, tab.elements);
      if (imageIssue) return errorResult(imageIssue);
      const tabId = tab.id;
      // Both modes are one changeset (docs/specs/015-api/mcp-server.md §4.4): applied, laid out and
      // relayed by the api, kept through anyone's next save. ops mode is based on what the model
      // read, so nothing a person saved in between is overwritten.
      let body: ChangesetRequest;
      if (args.mode === 'replace') {
        if (!args.elements) {
          return errorResult('replace mode requires "elements".');
        } else {
          const drawn = args.elements ? packFreehandPoints(args.elements) : null;
          if (drawn && 'error' in drawn) return errorResult(drawn.error);
          const given = drawn?.elements;
          const valueIssue = given ? elementsIssue(given) : null;
          if (valueIssue) return errorResult(valueIssue);
          // The new elements are the whole tab, so an arrow end may name only them.
          const ended = given ? resolveArrowEnds(given, idsOf(given)) : null;
          if (ended && 'error' in ended) return errorResult(ended.error);
          body = {
            replace: replaceBodyFrom({
              ...(ended ? { elements: ended.elements } : {}),
              ...(args.layout ? { layout: args.layout } : {}),
            }),
          };
        }
      } else if (args.edits !== undefined) {
        if (args.ops) return errorResult('ops mode takes "ops" or "edits", not both.');
        // Edit operations as text, parsed and applied by the api (docs/specs/015-api/mcp-server.md §4.4 "Edits").
        body = { operations: args.edits, base: editsBase(tab, args.rev) };
      } else {
        if (!args.ops) return errorResult('ops mode requires "ops" or "edits".');
        const operations = mcpOpsToEditOperations(args.ops, tab);
        if (typeof operations === 'string') return errorResult(operations);
        body = { operations, base: baseFor(args.ops, tab, args.rev) };
      }
      let answer;
      try {
        answer = await submitChangeset(env, token, args.designId, tabId, body);
      } catch (err) {
        if (isChangesetRefusal(err)) return errorResult(changesetErrorText(err));
        throw err;
      }
      const { tab: next } = await apiJson<TabResponse>(
        env,
        token,
        `/designs/${encodeURIComponent(args.designId)}/tabs/${encodeURIComponent(tabId)}`,
      ).catch(afterChanged);
      // An edit that changed nothing records no changeset and so carries no lint: the tab's own lint is read instead, so
      // the answer still says what is wrong with it rather than "lint unavailable".
      const lint =
        answer.lint ??
        (answer.changeset ? null : (await lintReportsOf(env, token, args.designId, [tabId]))[0]!);
      return imageResult(
        {
          id: args.designId,
          designId: args.designId,
          tabId,
          url: deepLink(env, args.designId),
          changesetId: answer.changeset?.id ?? null,
          rev: next.rev,
          text: mcpResultText(answer.text, contentOrigin(tab.elements)),
          lint: lintLineOf(lint),
        },
        next,
        { env, token, designId: args.designId },
        [lintTextOf(lint)],
      );
    },
    VIEW_TOOL_META,
  );
}
