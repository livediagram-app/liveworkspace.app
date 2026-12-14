import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));

import { connectTestClient } from './mcp-test-client';

// docs/specs/029-sheets/sheet-store.md "A Sheet element always names its sheet", through the real MCP SDK: the
// element an agent once wrote by hand (Work Tracker 1808), a Sheet with no sheet behind it, is refused by every tool
// that takes whole elements, before anything reaches the api, naming add_sheet and the blank-spreadsheet template.

const ORPHAN = {
  id: 'sheet1',
  type: 'shape',
  shape: 'plan-sheet',
  x: 0,
  y: 0,
  width: 960,
  height: 560,
};

async function connect() {
  const sent: { method: string; path: string }[] = [];
  const client = await connectTestClient(async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    sent.push({ method: request.method, path });
    if (/\/tabs\/[^/]+$/.test(path) && request.method === 'GET')
      return Response.json({ tab: { id: 't1', name: 'Tab', rev: 1, elements: [] } });
    return Response.json({
      project: { id: 'd1', name: 'Plan', tabs: [{ id: 't1', name: 'Tab' }] },
    });
  });
  return { client, sent };
}

const textOf = (
  result: Awaited<ReturnType<Awaited<ReturnType<typeof connect>>['client']['callTool']>>,
) => (result.content as { type: string; text: string }[]).map((c) => c.text).join('\n');

describe('a Sheet with no sheet, through every tool that takes elements', () => {
  const calls: [string, Record<string, unknown> & { mode?: string }][] = [
    ['create_project', { name: 'Plan', tabs: [{ name: 'Sheet', elements: [ORPHAN] }] }],
    ['add_tab', { projectId: 'd1', name: 'Sheet', elements: [ORPHAN] }],
    ['update_project', { projectId: 'd1', tabId: 't1', mode: 'replace', elements: [ORPHAN] }],
    [
      'update_project',
      { projectId: 'd1', tabId: 't1', mode: 'ops', ops: [{ op: 'add', element: ORPHAN }] },
    ],
  ];

  for (const [name, args] of calls) {
    it(`${name} ${args.mode ?? ''} refuses it, writing nothing`, async () => {
      const { client, sent } = await connect();
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError).toBe(true);
      const text = textOf(result);
      expect(text).toContain(`element "sheet1": a plan-sheet frames one of the plan's sheets`);
      expect(text).toContain('add_sheet');
      expect(text).toContain('blank-spreadsheet template');
      expect(sent.filter((s) => s.method !== 'GET')).toEqual([]);
    });
  }
});
