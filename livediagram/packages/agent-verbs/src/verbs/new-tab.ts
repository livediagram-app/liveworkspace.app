// A new tab's look and layout as `document create` and `tab add` take them (docs/specs/015-api/cli.md "Commands"), the
// flags the MCP's create_document and add_tab take: a theme, finish and font, or a whole look (`--style`, `auto` for
// the one the diagram suits), elements laid out or kept where they are, and `--tidy` to untangle crossing arrows.

import { z } from 'zod';
import type { ChangesetReplaceBody } from '@livediagram/api-schema';
import {
  lookIssue,
  pickLook,
  resolveGraphInput,
  resolveTabLook,
  type GraphInput,
  type LookAsked,
  type TabLook,
} from '@livediagram/document';
import { applyReplace, formatRejections } from '@livediagram/edit-operations';
import { VerbRefusal, type VerbContext } from '../define';
import { untangleStep } from '../untangle';

// How a look is changed after, in this CLI's words.
const LOOK_CHANGE_CLI = 'livediagram tab style (--theme, --finish, --font or --style)';

export const lookFlags = {
  theme: z.string().optional().describe('A theme id'),
  finish: z.string().optional().describe('flexible, professional, sketch or marker'),
  font: z.string().optional().describe('A typeface id, or default'),
  style: z.string().optional().describe('A look by kind of diagram, or auto'),
};

export const drawFlags = {
  layout: z
    .enum(['auto', 'preserve'])
    .optional()
    .describe('auto lays elements out, preserve keeps them'),
  tidy: z.boolean().optional().describe('Untangle crossing arrows'),
};

type Drawn = { layout?: 'auto' | 'preserve'; tidy?: boolean };

/** The look the flags ask for, the file's own `replace` look filling what they leave out; refused when unknown. */
export function askedLook(flags: LookAsked, file: ChangesetReplaceBody = {}): LookAsked {
  const asked: LookAsked = {
    ...(flags.style !== undefined ? { style: flags.style } : {}),
    ...((flags.theme ?? file.theme) !== undefined ? { theme: flags.theme ?? file.theme } : {}),
    ...((flags.finish ?? file.finish) !== undefined ? { finish: flags.finish ?? file.finish } : {}),
    ...((flags.font ?? file.font) !== undefined ? { font: flags.font ?? file.font } : {}),
  };
  const issue = lookIssue(asked);
  if (issue)
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: issue,
      hint: 'livediagram guide build',
    });
  return asked;
}

/**
 * The look of new tabs drawn from these sources: what is asked, a named style filling the rest, and with `--style
 * auto` the look their diagrams suit, said on stderr. A template keeps its own design unless a look is named.
 */
export function lookOf(
  ctx: Pick<VerbContext, 'notice'>,
  asked: LookAsked,
  tabs: readonly { name: string; body: ChangesetReplaceBody }[],
): { drawn: TabLook; template: TabLook } {
  const drawnTabs = tabs.filter((t) => t.body.template === undefined);
  const drawn = resolveTabLook(
    asked,
    asked.style === 'auto' && drawnTabs.length
      ? () =>
          pickLook(
            undefined,
            tabs.map((t) => ({
              name: t.name,
              graph: (t.body.graph as GraphInput | undefined) ?? null,
              ...(t.body.mermaid ? { mermaid: t.body.mermaid } : {}),
              ...(t.body.elements ? { elements: t.body.elements } : {}),
              template: t.body.template ?? null,
            })),
          )
      : null,
    LOOK_CHANGE_CLI,
  );
  if (drawn.line) ctx.notice(`look: ${drawn.line}`);
  return { drawn, template: resolveTabLook(asked, null) };
}

/** The replace body in a look: its theme, finish and font. */
export function dressed(body: ChangesetReplaceBody, look: TabLook): ChangesetReplaceBody {
  const { theme: _t, finish: _f, font: _o, ...rest } = body;
  return {
    ...rest,
    ...(look.theme ? { theme: look.theme } : {}),
    ...(look.finish ? { finish: look.finish } : {}),
    ...(look.font ? { font: look.font } : {}),
  };
}

// The graph a body's graph or Mermaid reads as here, or nothing: one this cannot read goes to the api as it is.
function readGraph(body: ChangesetReplaceBody): ReturnType<typeof resolveGraphInput> {
  if (body.graph === undefined && body.mermaid === undefined) return {};
  try {
    return resolveGraphInput(
      body.graph !== undefined ? { graph: body.graph as GraphInput } : { mermaid: body.mermaid! },
    );
  } catch {
    return {};
  }
}

/**
 * What a created document's drawing leaves out of the graph given (docs/specs/015-api/mcp-server.md §4.7 "What a graph
 * leaves out"), said on stderr: a create answers with the document alone, where a `replace` answers with its notes.
 */
export function sayLeftOut(
  ctx: Pick<VerbContext, 'notice'>,
  body: ChangesetReplaceBody,
  name: string,
): void {
  for (const note of readGraph(body).notes ?? [])
    ctx.notice(`tab ${JSON.stringify(name)}: ${note}`);
}

/**
 * The body laid out as asked: the layout given (else the file's), and with `--tidy` a graph or Mermaid drawn again
 * when it clearly crosses less (sent as the graph it became), or elements laid out by the server when that tangles
 * less. What it did is said on stderr. A source that cannot be read here is sent as it is, for the api's own answer.
 */
export function laidOut(
  ctx: Pick<VerbContext, 'notice'>,
  body: ChangesetReplaceBody,
  flags: Drawn,
  name: string,
): ChangesetReplaceBody {
  const layout = flags.layout ?? body.layout;
  const placed = layout ? { ...body, layout } : body;
  if (!flags.tidy) return placed;
  const { graph } = readGraph(body);
  const step = untangleStep(graph, body.elements ?? null, { tidy: true, layout }, name);
  for (const note of step.notes) ctx.notice(note);
  if (graph) {
    if (step.graph === graph) return placed;
    const { mermaid: _m, graph: _g, ...rest } = placed;
    return { ...rest, graph: step.graph };
  }
  return step.layout ? { ...placed, layout: step.layout } : placed;
}

/**
 * A seeded tab of elements, compiled here as a `replace` compiles them (laid out as asked, painted in the theme), so
 * a created document's elements land as `tab add`'s do; the api compiles a graph, Mermaid or template itself.
 */
export function elementsTab(id: string, name: string, body: ChangesetReplaceBody): unknown {
  const made = applyReplace(
    null,
    { elements: body.elements!, ...(body.layout ? { layout: body.layout } : {}) },
    {
      tabId: id,
      name,
      ...(body.theme ? { themeId: body.theme } : {}),
      ...(body.finish ? { finish: body.finish } : {}),
      ...(body.font ? { font: body.font } : {}),
      ...(body.sources !== undefined ? { sources: body.sources } : {}),
    },
  );
  if ('errors' in made)
    throw new VerbRefusal({
      status: 422,
      code: made.errors[0]!.code,
      message: `tab ${JSON.stringify(name)}: its elements were refused`,
      lines: formatRejections(made.errors),
      hint: 'livediagram guide build',
    });
  return made.tab;
}
