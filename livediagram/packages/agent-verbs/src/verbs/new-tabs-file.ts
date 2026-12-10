// `document create --tabs <file>` (docs/specs/015-api/cli.md "Commands"): a document's tabs from one JSON file, each as
// the MCP's create_document takes it ({ name, graph | mermaid | elements | template, theme }), checked by the same
// schema before anything is sent.

import { strayTabKey } from '@liveworkspace/agent-verbs/tab-theme';
import type { ChangesetReplaceBody } from '@livediagram/api-schema';
import { isRecord } from '@livediagram/document';
import { resolveTemplate, templateTabName } from '@livediagram/templates';
import { VerbRefusal, type VerbContext } from '../define';
import { createDocumentShape } from '../mcp/schema';

const SOURCES = ['graph', 'mermaid', 'elements', 'template'] as const;
const HINT = 'a JSON list of tabs, or { "tabs": [...] }: livediagram guide build';

type NewTab = { name: string; body: ChangesetReplaceBody; own: true };

function refuse(message: string, lines: string[] = []): never {
  throw new VerbRefusal({ status: 400, code: 'invalid_value', message, lines, hint: HINT });
}

/** The tabs a --tabs file holds, each with its name (its template's title, else "Tab n", when it names none). */
export async function tabsOfFile(
  ctx: Pick<VerbContext, 'readInput'>,
  path: string,
): Promise<NewTab[]> {
  const named = path === '-' ? 'stdin' : path;
  let raw: unknown;
  try {
    raw = JSON.parse(await ctx.readInput(path));
  } catch {
    refuse(`${named} is not JSON`);
  }
  const list = isRecord(raw) ? raw.tabs : raw;
  const tabsSchema = createDocumentShape.tabs.unwrap();
  const stray = strayTabKey(list, Object.keys(tabsSchema.element.shape));
  if (stray) refuse(`${named}: ${stray}`);
  const parsed = tabsSchema.safeParse(list);
  if (!parsed.success)
    refuse(
      `${named} holds no tabs create can make`,
      parsed.error.issues.map((i) => `${i.path.join('.') || 'tabs'}: ${i.message}`),
    );
  return parsed.data.map((tab, i) => {
    const sources = SOURCES.filter((key) => tab[key] !== undefined);
    if (sources.length !== 1)
      refuse(`tab ${i + 1}: give one of graph, mermaid, elements or template`);
    const kind = tab.template === undefined ? null : resolveTemplate(tab.template);
    const name = tab.name ?? (kind && templateTabName(kind)) ?? `Tab ${i + 1}`;
    const { name: _n, ...body } = tab;
    return { name, body, own: true };
  });
}
