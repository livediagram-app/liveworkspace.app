// `document style` (docs/specs/015-api/cli.md "Commands"): style_document on the command line. A knowledgebase's
// look, its theme, fonts and reading sizes, through the metadata write's knowledgeStyle (`PUT /documents/<id>`),
// built by the same knowledgeStyleWriteOf the MCP sends. The api checks the ids and answers a refusal in its words.
import { z } from 'zod';
import type { DocumentResponse } from '@liveknowledge/api-schema';
import { defineVerb, VerbRefusal } from '../define';
import { knowledgeStyleWriteOf, restyledLine, styleDocumentShape } from '../mcp/style-tool';
import { documentOf } from './shared';

const { textSize, lineSpacing, headingStyle } = styleDocumentShape;

export const documentStyle = defineVerb({
  id: 'document.style',
  summary: 'Change a knowledgebase’s theme, fonts or reading sizes',
  description:
    'Restyles a knowledgebase: every page is drawn in its style. --font sets the heading and body fonts both, unless one is named beside it; --accent none goes back to the theme’s. Needs the write scope.',
  behaviour: 'write',
  input: z.object({
    doc: z.string().describe('A name, id prefix or liveknowledge URL'),
    theme: z.string().optional().describe('A theme id'),
    font: z.string().optional().describe('A font id for headings and text both'),
    headingFont: z.string().optional().describe('A font id for headings'),
    bodyFont: z.string().optional().describe('A font id for text'),
    textSize: textSize.describe('small, medium or large'),
    lineSpacing: lineSpacing.describe('compact, comfortable or relaxed'),
    headingStyle: headingStyle.describe('plain or ruled'),
    accent: z
      .string()
      .regex(
        /^(none|#(?:[0-9a-f]{3}|[0-9a-f]{6}))$/i,
        'a hex colour such as #2563eb, or none for the theme’s own',
      )
      .optional()
      .describe('A hex accent, or none for the theme’s'),
  }),
  output: z.object({
    id: z.string(),
    style: z.record(z.string(), z.unknown()),
    lines: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const { doc, accent, ...fields } = input;
    const write = knowledgeStyleWriteOf({
      ...fields,
      ...(accent !== undefined ? { accent: accent === 'none' ? null : accent } : {}),
    });
    if (!write)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message:
          'style needs one of --theme, --font, --heading-font, --body-font, --text-size, --line-spacing, --heading-style or --accent',
        hint: `liveknowledge document style ${JSON.stringify(doc)} --text-size large`,
      });
    const found = await documentOf(ctx, doc);
    const { document } = await ctx.api.json<DocumentResponse>(
      `/documents/${encodeURIComponent(found.id)}`,
      { method: 'PUT', body: JSON.stringify({ knowledgeStyle: write }) },
    );
    return {
      id: found.id,
      style: document.knowledgeStyle ?? {},
      lines: [restyledLine(write)],
    };
  },
  text: (o) => o.lines.map((l) => `~ ${l}`),
  quiet: (o) => [o.id],
  cli: {
    positionals: ['doc'],
    examples: [
      'liveknowledge document style Handbook --font inter --text-size large',
      'liveknowledge document style 3f9c --heading-style ruled --accent none',
    ],
    prints: 'what was restyled',
  },
});
