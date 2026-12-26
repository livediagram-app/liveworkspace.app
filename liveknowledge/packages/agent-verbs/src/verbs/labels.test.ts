import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { VerbRefusal, type Verb, type VerbContext } from '../define';
import { contextOf, DOC_A, fakeApi } from '../testing/fake-api';
import { changeLabels, labelPage, LabelChangeStopped } from '../knowledge/labels';
import { label, labels } from './labels';

// Labels on the command line (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents"): `labels` lists
// or makes one change by name, `label` puts labels on a page and takes them off, through the routes the MCP's
// list_labels, change_labels and label_page call.

const base = `/documents/${DOC_A}`;
const LISTED = [
  { id: 'lbl_dinner', name: 'Dinner', colour: 'blue', pages: 3 },
  { id: 'lbl_veg', name: 'Vegan', colour: 'green', pages: 1 },
];

function setup(routes: Record<string, (request: Request) => unknown>) {
  const sent: string[] = [];
  const recording = Object.fromEntries(
    Object.entries(routes).map(([path, answer]) => [
      path,
      async (request: Request) => {
        const body = request.method === 'GET' ? '' : await request.text();
        sent.push(
          `${request.method} ${new URL(request.url).pathname.replace(/^\/api/, '')}${body ? ` ${body}` : ''}`,
        );
        const out = answer(request);
        return out instanceof Response ? out : Response.json(out);
      },
    ]),
  );
  const api = fakeApi({ [base]: { document: { id: DOC_A, name: 'Recipes' } }, ...recording });
  return { ctx: contextOf(api, [], []) as unknown as VerbContext, sent };
}

const run = <I extends z.ZodObject, O extends z.ZodType>(
  verb: Verb<I, O>,
  ctx: VerbContext,
  input: z.infer<I>,
) => verb.run!(ctx, input);

describe('labels', () => {
  it('lists the labels, most used first, with their colours and counts', async () => {
    const { ctx, sent } = setup({ [`${base}/labels`]: () => ({ labels: LISTED }) });
    const out = await run(labels, ctx, { doc: DOC_A });
    expect(sent).toEqual([`GET ${base}/labels`]);
    expect(labels.text!(out)).toEqual(['Dinner · blue · 3 pages', 'Vegan · green · 1 page']);
    expect(labels.quiet!(out)).toEqual(['Dinner', 'Vegan']);
  });

  it('says a knowledgebase with none has none', async () => {
    const { ctx } = setup({ [`${base}/labels`]: () => ({ labels: [] }) });
    expect(labels.text!(await run(labels, ctx, { doc: DOC_A }))).toEqual(['no labels']);
  });

  it('makes, renames, recolours and deletes by name, one change a call', async () => {
    const made = { id: 'lbl_new', name: 'Lunch', colour: 'red' };
    const { ctx, sent } = setup({
      [`${base}/labels`]: (r) =>
        r.method === 'POST' ? { label: made, labels: [...LISTED, made] } : { labels: LISTED },
      [`${base}/labels/lbl_veg`]: (r) =>
        r.method === 'DELETE'
          ? { labels: [LISTED[0]] }
          : { label: { ...LISTED[1], name: 'Plant', colour: 'teal' }, labels: LISTED },
    });
    const make = await run(labels, ctx, { doc: DOC_A, make: 'Lunch', colour: 'red' });
    expect(labels.text!(make)[0]).toBe('+ Made "Lunch" (red).');
    const renamed = await run(labels, ctx, { doc: DOC_A, rename: 'vegan', to: 'Plant' });
    expect(labels.text!(renamed)[0]).toBe('+ Renamed "Vegan" to "Plant".');
    const recoloured = await run(labels, ctx, { doc: DOC_A, recolour: 'Vegan', colour: 'teal' });
    expect(labels.text!(recoloured)[0]).toBe('+ "Vegan" is teal now.');
    const deleted = await run(labels, ctx, { doc: DOC_A, delete: 'VEGAN' });
    expect(labels.text!(deleted)[0]).toBe('+ Deleted "Vegan", taken off 1 page.');
    expect(sent.filter((s) => !s.startsWith('GET'))).toEqual([
      `POST ${base}/labels {"name":"Lunch","colour":"red"}`,
      `PUT ${base}/labels/lbl_veg {"name":"Plant"}`,
      `PUT ${base}/labels/lbl_veg {"colour":"teal"}`,
      `DELETE ${base}/labels/lbl_veg`,
    ]);
  });

  it('refuses a label it lacks, the api’s refusal, and flags it cannot read, in words', async () => {
    const { ctx } = setup({
      [`${base}/labels`]: (r) =>
        r.method === 'POST'
          ? Response.json(
              { error: 'label_name_taken', message: 'A label is already called that.' },
              { status: 409 },
            )
          : { labels: LISTED },
    });
    await expect(run(labels, ctx, { doc: DOC_A, delete: 'Lunch' })).rejects.toThrow(
      'No label is called "Lunch". Labels here: Dinner, Vegan.',
    );
    await expect(run(labels, ctx, { doc: DOC_A, make: 'dinner' })).rejects.toThrow(
      'A label is already called that.',
    );
    for (const input of [{ make: 'A', delete: 'B' }, { rename: 'Vegan' }, { recolour: 'Vegan' }])
      await expect(run(labels, ctx, { doc: DOC_A, ...input })).rejects.toBeInstanceOf(VerbRefusal);
  });
});

describe('changeLabels and labelPage', () => {
  it('refuses a new name or a colour beside no change that takes it, before any request', async () => {
    const { ctx, sent } = setup({ [`${base}/labels`]: () => ({ labels: LISTED }) });
    for (const flags of [
      { to: 'Supper' },
      { colour: 'red' },
      { make: 'Lunch', to: 'Supper' },
      { rename: 'Dinner', to: 'Supper', colour: 'red' },
    ])
      await expect(run(labels, ctx, { doc: DOC_A, ...flags })).rejects.toMatchObject({
        code: 'usage',
      });
    expect(sent).toEqual([]);
  });

  it('words a change the api answers without the label, a label on no page or on several, and none to name', async () => {
    const { ctx } = setup({
      [`${base}/labels`]: (r) =>
        r.method === 'POST'
          ? { labels: LISTED }
          : { labels: [{ ...LISTED[0]!, pages: 0 }, LISTED[1]] },
      [`${base}/labels/lbl_dinner`]: () => ({ labels: LISTED }),
      [`${base}/labels/lbl_veg`]: () => ({ labels: LISTED }),
    });
    expect(
      await changeLabels(ctx.api, DOC_A, [
        { make: 'Lunch' },
        { rename: 'Vegan', to: 'Plant' },
        { recolour: 'Vegan', colour: 'teal' },
        { delete: 'Dinner' },
      ]),
    ).toEqual([
      'Made "Lunch" ().',
      'Renamed "Vegan" to "Plant".',
      '"Vegan" is teal now.',
      'Deleted "Dinner".',
    ]);
    const several = setup({
      [`${base}/labels`]: () => ({ labels: [{ ...LISTED[0]!, pages: 2 }] }),
      [`${base}/labels/lbl_dinner`]: () => ({ labels: [] }),
    });
    expect(await changeLabels(several.ctx.api, DOC_A, [{ delete: 'Dinner' }])).toEqual([
      'Deleted "Dinner", taken off 2 pages.',
    ]);
    const none = setup({ [`${base}/labels`]: () => ({ labels: [] }) });
    await expect(changeLabels(none.ctx.api, DOC_A, [{ delete: 'Dinner' }])).rejects.toThrow(
      'This knowledgebase has no labels.',
    );
  });

  it('passes on a failure that is no refusal, from the library and the command', async () => {
    const { ctx } = setup({
      [`${base}/labels`]: (r) =>
        r.method === 'POST' ? new Response('down', { status: 503 }) : { labels: LISTED },
    });
    const failed = changeLabels(ctx.api, DOC_A, [{ make: 'Lunch' }]);
    await expect(failed).rejects.not.toBeInstanceOf(LabelChangeStopped);
    await expect(failed).rejects.toBeTruthy();
    // After a change that landed, it stops saying what was done.
    const partWay = setup({
      [`${base}/labels`]: (r) =>
        r.method === 'POST' ? new Response('down', { status: 503 }) : { labels: LISTED },
      [`${base}/labels/lbl_dinner`]: () => ({ labels: [] }),
    });
    await expect(
      changeLabels(partWay.ctx.api, DOC_A, [{ delete: 'Dinner' }, { make: 'Lunch' }]),
    ).rejects.toMatchObject({ message: expect.stringContaining('failed part way') });
    await expect(run(labels, ctx, { doc: DOC_A, make: 'Lunch' })).rejects.not.toBeInstanceOf(
      VerbRefusal,
    );
  });

  it('sends only the side of a page edit that names labels', async () => {
    const { ctx, sent } = setup({
      [`${base}/pages/soup/labels`]: () => ({
        page: { id: 'soup', title: 'Soup' },
        labels: [],
        made: [],
      }),
    });
    await labelPage(ctx.api, DOC_A, 'soup', { add: [], remove: ['Vegan'] });
    await labelPage(ctx.api, DOC_A, 'soup', { add: ['Vegan'] });
    expect(sent).toEqual([
      `PUT ${base}/pages/soup/labels {"remove":["Vegan"]}`,
      `PUT ${base}/pages/soup/labels {"add":["Vegan"]}`,
    ]);
  });
});

describe('label', () => {
  it('puts labels on a page and takes them off by name, in one request', async () => {
    const { ctx, sent } = setup({
      [`${base}/pages/Lentil%20Soup/labels`]: () => ({
        page: { id: 'soup', title: 'Lentil Soup' },
        labels: ['Dinner', 'Vegan'],
        made: [{ id: 'lbl_veg', name: 'Vegan', colour: 'green' }],
      }),
    });
    const out = await run(label, ctx, {
      doc: DOC_A,
      page: 'Lentil Soup',
      add: 'Dinner, Vegan',
      remove: 'Lunch',
    });
    expect(sent).toEqual([
      `PUT ${base}/pages/Lentil%20Soup/labels {"add":["Dinner","Vegan"],"remove":["Lunch"]}`,
    ]);
    expect(label.text!(out)).toEqual(['~ "Lentil Soup" (soup) · Dinner, Vegan', '+ made Vegan']);
    expect(label.quiet!(out)).toEqual(['Dinner', 'Vegan']);
  });

  it('says a page left with none has none, and asks for --add or --remove', async () => {
    const { ctx } = setup({
      [`${base}/pages/soup/labels`]: () => ({
        page: { id: 'soup', title: 'Soup' },
        labels: [],
        made: [],
      }),
    });
    const out = await run(label, ctx, { doc: DOC_A, page: 'soup', remove: 'Vegan' });
    expect(label.text!(out)).toEqual(['~ "Soup" (soup) · no labels']);
    await expect(run(label, ctx, { doc: DOC_A, page: 'soup', add: ' , ' })).rejects.toBeInstanceOf(
      VerbRefusal,
    );
  });
});
