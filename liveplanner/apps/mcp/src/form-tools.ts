// The form tools (docs/specs/030-forms/forms.md "Agents", docs/specs/015-api/mcp-server.md §4.9e): read_form,
// add_form, change_form, share_form, try_form, read_form_results and change_form_rounds, over the verbs the CLI shares (@liveplanner/agent-verbs). A refusal is a tool
// error that says what is there. A write answers with the form's picture, as the other writing tools do.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { TabResponse } from '@liveplanner/api-schema';
import {
  addForm,
  changeForm,
  changeFormRounds,
  readForm,
  readFormResults,
  shareForm,
  tryForm,
  type FormCallResult,
} from '@liveplanner/agent-verbs';
import {
  mcpAddForm,
  mcpChangeForm,
  mcpChangeFormRounds,
  mcpReadForm,
  mcpReadFormResults,
  mcpShareForm,
  mcpTryForm,
} from '@liveplanner/agent-verbs/mcp';
import { apiJson, clientFor } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { afterChanged } from '@liveworkspace/mcp-kit/tool-result';
import { imageResult } from './image-result';
import { registerTool } from './tool-annotations';
import { appBase, deepLink, errorResult, requireToken, textResult } from './tool-helpers';

// The form link anyone fills the form in at.
const formLinkUrl = (env: Pick<Env, 'CONSENT_BASE_URL'>, code: string) =>
  `${appBase(env)}/form/${code}`;

// `wrote`: the call changed the form, so a failed read of its picture says the change stands.
async function answer(
  env: Env,
  token: string,
  result: FormCallResult,
  image: boolean,
  wrote: boolean,
) {
  if (!result.ok) return errorResult(result.message);
  const { reading, projectId, lines, made } = result;
  const { code, ...rest } = reading;
  const value = {
    projectId,
    ...rest,
    link: code ? formLinkUrl(env, code) : null,
    ...(lines.length ? { lines } : {}),
    ...(made.length ? { made } : {}),
    url: deepLink(env, projectId),
  };
  if (!image) return textResult(value);
  const { tab } = await apiJson<TabResponse>(
    env,
    token,
    `/projects/${encodeURIComponent(projectId)}/tabs/${encodeURIComponent(reading.tabId)}`,
  ).catch((err: unknown) => {
    if (wrote) return afterChanged(err);
    throw err;
  });
  return imageResult(value, tab);
}

export function registerFormTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpReadForm, async (args, extra) => {
    const token = requireToken(extra);
    const result = await readForm(clientFor(env, token), args.projectId, args.tab);
    return answer(env, token, result, !!args.image, false);
  });

  registerTool(server, env, mcpAddForm, async (args, extra) => {
    const token = requireToken(extra);
    const result = await addForm(clientFor(env, token), args, 'mcp');
    return answer(env, token, result, true, true);
  });

  registerTool(server, env, mcpChangeForm, async (args, extra) => {
    const token = requireToken(extra);
    const result = await changeForm(
      clientFor(env, token),
      args.projectId,
      args.tab,
      args.changes,
      'mcp',
    );
    return answer(env, token, result, true, args.changes.length > 0);
  });

  registerTool(server, env, mcpShareForm, async (args, extra) => {
    const token = requireToken(extra);
    const result = await shareForm(clientFor(env, token), args.projectId, args.tab, args.action);
    return answer(env, token, result, false, true);
  });

  registerTool(server, env, mcpTryForm, async (args, extra) => {
    const token = requireToken(extra);
    const result = await tryForm(clientFor(env, token), args.projectId, args.tab, args.answers);
    if (!result.ok) return errorResult(result.message);
    const { ok: _ok, ...value } = result;
    return textResult({ ...value, url: deepLink(env, result.projectId) });
  });

  registerTool(server, env, mcpReadFormResults, async (args, extra) => {
    const token = requireToken(extra);
    const result = await readFormResults(
      clientFor(env, token),
      args.projectId,
      args.tab,
      args.round,
    );
    if (!result.ok) return errorResult(result.message);
    const { ok: _ok, lines: _lines, ...value } = result;
    return textResult({ ...value, url: deepLink(env, result.projectId) });
  });

  registerTool(server, env, mcpChangeFormRounds, async (args, extra) => {
    const token = requireToken(extra);
    const { projectId, tab, ...change } = args;
    const result = await changeFormRounds(clientFor(env, token), projectId, tab, change, 'mcp');
    if (!result.ok) return errorResult(result.message);
    const { tabId, round, rounds, lines } = result;
    return textResult({ projectId, tabId, round, rounds, lines, url: deepLink(env, projectId) });
  });
}
