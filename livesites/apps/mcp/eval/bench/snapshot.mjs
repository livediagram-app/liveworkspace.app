// Reads back every site a run touched, through the same MCP tools an assistant has, so a task's checks judge
// what was made rather than what the agent said it made. Read-only: it never writes.
import { resultJson, resultText } from '@liveworkspace/mcp-kit/eval/mcp-client';
import { pagesOf } from './checks.mjs';

const BUDGET = 50_000;

async function snapshotSite(client, siteId) {
  const read = async (args) => client.call('read_site', { siteId, budget: BUDGET, ...args });
  const first = resultJson(await client.call('read_site', { siteId, format: 'json' }));
  if (!first) return { id: siteId, missing: true };
  const view = resultText(await read({}));
  const site = { id: siteId, name: first.name, view, pages: [] };
  // Each page with its nodes: the words, pictures and links on it.
  for (const page of pagesOf({ sites: [site] }))
    site.pages.push(resultText(await read({ ref: page.id })));
  return site;
}

export async function snapshot(client, siteIds) {
  const sites = [];
  for (const id of siteIds) sites.push(await snapshotSite(client, id));
  return { sites };
}
