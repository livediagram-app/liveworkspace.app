// `tab style` (docs/specs/015-api/cli.md "Commands"): the MCP's style_site. A tab's theme, finish or font changed
// after it was made, one tab or every tab, through the run both doors share (styleTabs), each value checked by the
// MCP's own schema so a typo is refused naming the ids there are.
import { z } from 'zod';
import { defineVerb, VerbRefusal } from '../define';
import { styleSiteShape } from '../mcp/schema';
import { styleTabs } from '../pages/style-tabs';
import { resolveTab } from '../addressing';
import { siteItemOf } from './shared';

export const tabStyle = defineVerb({
  id: 'tab.style',
  summary: 'Restyle tabs: theme, finish or font',
  description:
    "Changes the theme, finish or font of one tab (--tab) or every tab, as the editor's Tab Style does: colours still on the old theme move to the new one. Prints a line per tab restyled.",
  behaviour: 'write',
  input: z.object({
    site: z.string().describe('A name, id prefix or livesites URL'),
    tab: z.string().optional().describe('A tab name or id prefix; every tab when omitted'),
    theme: styleSiteShape.theme.describe('A theme id, such as ocean'),
    finish: styleSiteShape.finish.describe('How it is drawn'),
    font: styleSiteShape.font,
  }),
  output: z.object({
    tabs: z.array(z.object({ tabId: z.string(), name: z.string(), rev: z.number() })),
    lines: z.array(z.string()),
  }),
  listKey: 'tabs',
  run: async (ctx, input) => {
    const siteItem = await siteItemOf(ctx, input.site);
    const tabId = input.tab
      ? resolveTab(siteItem.tabs, input.tab, input.site, ctx.log).id
      : undefined;
    const done = await styleTabs(ctx.api, siteItem.id, tabId, input, 'cli');
    if (!done.ok)
      throw new VerbRefusal({
        status: 400,
        code: done.code,
        message: done.message,
        hint: 'see the flags with: livesites help tab style',
      });
    return { tabs: done.tabs, lines: done.lines };
  },
  text: ({ lines }) => lines.map((l) => `~ ${l}`),
  quiet: ({ tabs }) => tabs.map((t) => t.tabId),
  cli: {
    positionals: ['site'],
    examples: [
      'livesites tab style "Brand kit" --theme ocean',
      'livesites tab style 3f9c --tab Home --finish sketch --font lora',
    ],
    prints: '~ Restyled tab "<name>": <what changed>. per tab',
  },
});
