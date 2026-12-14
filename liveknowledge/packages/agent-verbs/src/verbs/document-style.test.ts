import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { knowledgeStyleWriteOf } from '../mcp/style-tool';
import { documentStyle } from './document-style';

// `document style` (docs/specs/015-api/cli.md "Commands"): style_document on the command line.

function setup(answer: () => Response) {
  const sent: unknown[] = [];
  const api = fakeApi({
    ...library,
    [`/documents/${DOC_A}`]: async (req: Request) => {
      if (req.method === 'GET') return Response.json(tabsOfA[`/documents/${DOC_A}`]);
      sent.push(JSON.parse(await req.text()));
      return answer();
    },
  });
  return { api, sent, ctx: contextOf(api) };
}

describe('document style', () => {
  it('sends the knowledgeStyle the flags ask for, one font for both unless one is named', async () => {
    const { ctx, sent } = setup(() =>
      Response.json({ document: { knowledgeStyle: { theme: 'ocean' } } }),
    );
    const out = await documentStyle.run!(
      ctx,
      documentStyle.input.parse({
        doc: 'Auth flow',
        font: 'inter',
        headingFont: 'lora',
        textSize: 'large',
        accent: 'none',
      }),
    );
    await documentStyle.run!(ctx, { doc: 'Auth flow', accent: '#ff0000', font: 'inter' });
    await documentStyle.run!(ctx, { doc: 'Auth flow', font: 'inter', bodyFont: 'lora' });
    expect(sent).toEqual([
      {
        knowledgeStyle: {
          headingFont: 'lora',
          textSize: 'large',
          accent: null,
          bodyFont: 'inter',
        },
      },
      { knowledgeStyle: { accent: '#ff0000', headingFont: 'inter', bodyFont: 'inter' } },
      { knowledgeStyle: { bodyFont: 'lora', headingFont: 'inter' } },
    ]);
    expect(out.style).toEqual({ theme: 'ocean' });
    expect(documentStyle.text!(out)).toEqual([
      '~ Restyled the knowledgebase: headingFont lora, textSize large, accent the theme’s, bodyFont inter.',
    ]);
    expect(documentStyle.quiet!(out)).toEqual([DOC_A]);
  });

  it('answers an empty style when the api says none', async () => {
    const { ctx } = setup(() => Response.json({ document: {} }));
    expect((await documentStyle.run!(ctx, { doc: 'Auth flow', theme: 'ocean' })).style).toEqual({});
  });

  it('refuses no field before asking the api, and passes the api’s refusal on', async () => {
    const { ctx, api } = setup(() =>
      Response.json({ error: 'invalid', message: 'No theme "x".' }, { status: 400 }),
    );
    await expect(documentStyle.run!(ctx, { doc: 'Auth flow' })).rejects.toMatchObject({
      code: 'usage',
      hint: 'liveknowledge document style "Auth flow" --text-size large',
    });
    expect(api.calls).toEqual([]);
    await expect(documentStyle.run!(ctx, { doc: 'Auth flow', theme: 'x' })).rejects.toMatchObject({
      status: 400,
    });
    expect(documentStyle.input.safeParse({ doc: 'a', textSize: 'huge' }).success).toBe(false);
  });
});

describe('knowledgeStyleWriteOf', () => {
  it('leaves out a field given as undefined, and is null for none', () => {
    expect(knowledgeStyleWriteOf({ theme: undefined, textSize: 'small' })).toEqual({
      textSize: 'small',
    });
    expect(knowledgeStyleWriteOf({ theme: undefined })).toBeNull();
  });
});

describe('document style --accent', () => {
  it('takes a hex colour or none, and refuses anything else in the flag’s own words', () => {
    expect(documentStyle.input.safeParse({ doc: 'k', accent: '#2563EB' }).success).toBe(true);
    expect(documentStyle.input.safeParse({ doc: 'k', accent: '#fff' }).success).toBe(true);
    expect(documentStyle.input.safeParse({ doc: 'k', accent: 'none' }).success).toBe(true);
    const bad = documentStyle.input.safeParse({ doc: 'k', accent: 'nope' });
    expect(bad.error?.issues[0]?.message).toBe(
      'a hex colour such as #2563eb, or none for the theme’s own',
    );
  });
});
