// `tab style` (docs/specs/015-api/cli.md "Commands"), the MCP's style_document: a tab's theme, finish and font, as the
// Tab Style dialog sets them, or every own tab's without --tab. Each tab is one `style` changeset, checked before the
// first write so a bad id never leaves the document half restyled.

import { z } from 'zod';
import type { Tab } from '@livediagram/document';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal } from '../define';
import { restyledLine, restyleIssue, styleGiven, targetTabs, withLook } from '../tab-style';
import { answerText, submitChangeset, writeFlags } from '../write';
import { lookFlags } from './new-tab';
import { documentOf, tabPath } from './shared';

export const tabStyle = defineVerb({
  id: 'tab.style',
  summary: 'Restyle a tab: theme, finish, font, or a whole look',
  description:
    'Sets a tab’s theme, finish and font, or all three with --style (a look by kind of diagram, or auto for the one its content suits), as the Tab Style dialog does: a theme recolours what is on the old theme’s colours and keeps colours set by hand. Without --tab, every tab of the document’s own. One changeset a tab.',
  behaviour: 'write',
  input: z.object({
    doc: z.string().describe('A name, id prefix or livediagram URL'),
    tab: z.string().optional().describe('A tab name or id prefix; every tab when omitted'),
    ...lookFlags,
    dryRun: writeFlags.dryRun,
    summary: writeFlags.summary,
    waitHeld: writeFlags.waitHeld,
  }),
  output: z.object({
    text: z.string(),
    dryRun: z.boolean(),
    changesets: z.array(z.object({ tabId: z.string(), id: z.string(), rev: z.number() })),
  }),
  run: async (ctx, input) => {
    const issue = restyleIssue(input);
    const given = styleGiven(input);
    if (issue)
      throw new VerbRefusal({
        status: 400,
        code:
          input.style === undefined && Object.keys(given).length === 0 ? 'usage' : 'invalid_value',
        message: issue,
        hint: `livediagram tab style ${JSON.stringify(input.doc)} --style auto`,
      });
    const document = await documentOf(ctx, input.doc);
    const targets = targetTabs(document.tabs, input.tab, (tabs, tab) =>
      resolveTab(tabs, tab, input.doc, ctx.log),
    );
    if (typeof targets === 'string')
      throw new VerbRefusal({
        status: 404,
        code: 'not_found',
        message: targets,
        hint: `livediagram tab ls ${JSON.stringify(input.doc)}`,
      });
    const lines: string[] = [];
    const changesets: { tabId: string; id: string; rev: number }[] = [];
    let dryRun = false;
    for (const tab of targets) {
      const style =
        input.style === undefined
          ? given
          : await withLook(
              given,
              input.style,
              async () =>
                (await ctx.api.json<{ tab: Tab }>(tabPath(document.id, tab.id))).tab.elements,
              tab.name,
            );
      const target = { documentId: document.id, tabId: tab.id, tabName: tab.name, doc: input.doc };
      let response;
      try {
        // A restyle reads nothing it could overwrite: it goes without a base.
        response = await submitChangeset(ctx, target, { style }, { ...input, base: null });
      } catch (err) {
        // The tabs already restyled stay so: said on stderr before the refusal.
        for (const line of lines) ctx.notice(line);
        throw err;
      }
      dryRun = response.dryRun;
      const said = restyledLine(tab.name, style);
      lines.push(dryRun ? said.replace(/^Restyled/, 'Would restyle') : said, answerText(response));
      if (response.changeset)
        changesets.push({ tabId: tab.id, id: response.changeset.id, rev: response.changeset.rev });
    }
    return { text: lines.join('\n'), dryRun, changesets };
  },
  text: ({ text }) => [text],
  quiet: ({ changesets }) => changesets.map((c) => c.id),
  cli: {
    positionals: ['doc'],
    examples: [
      'livediagram tab style "Auth flow" --style auto',
      'livediagram tab style 3f9c --tab Overview --theme forest --finish sketch',
    ],
    prints:
      'Restyled tab "<name>": <what changed>, then the result lines and footer, one tab after another',
  },
});
