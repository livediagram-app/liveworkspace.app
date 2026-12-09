// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiDrawDraft } from '@livediagram/api-schema';
import type { Element, Tab } from '@livediagram/document';

// Draw with AI's parts (blueprint ai-drawing.md "The editor"): the preview's picture, the client's two calls and their
// refusals, and the Tools row with its ways in.

const api = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api/core', () => ({
  API_BASE: '/api',
  apiFetch: api.fetch,
  apiHeaders: async (_owner: string, opts: unknown) => ({ opts: JSON.stringify(opts) }),
  expectOk: async (res: Response): Promise<unknown> => res.json(),
}));
const door = vi.hoisted(() => ({
  published: [] as { key: string; items: readonly { id: string; badges?: readonly string[] }[] }[],
  asked: [] as string[],
}));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (key: string, items: readonly { id: string }[]) =>
    door.published.push({ key, items }),
  requestToolsView: (id: string) => door.asked.push(id),
}));

import { previewSvg } from './AiDrawPreview';
import { applyAiDraw, planAiDraw } from './ai-draw-client';
import { openAiDraw, useAiDrawOffered, useAiDrawTool } from './useAiDrawTool';

afterEach(() => {
  cleanup();
  api.fetch.mockReset();
  door.published.length = 0;
  door.asked.length = 0;
});

const box = (id: string, x: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 100,
  height: 50,
  label: id,
});

describe('previewSvg', () => {
  it('draws the draft’s tab and outlines only the boxes it touched', () => {
    const tab: Tab = { id: 't', name: 'T', elements: [box('a', 0)] };
    const svg = previewSvg(tab, {
      preview: [box('a', 0), box('b', 200)],
      touched: ['b', 'gone'],
    } as AiDrawDraft);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg.match(/stroke-dasharray="8 5"/g)).toHaveLength(1);
    expect(svg).toContain('<rect x="194" y="-6" width="112" height="62"');
  });
});

describe('the client', () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it('plans and applies on the tab’s routes as the editor', async () => {
    api.fetch.mockResolvedValueOnce(ok({ draft: null, reply: 'x', provider: 'built-in' }));
    const signal = new AbortController().signal;
    await planAiDraw('u', 'doc', 'tab 1', 'share', { prompt: 'p' }, signal);
    const [url, init] = api.fetch.mock.calls[0]! as [
      string,
      RequestInit & { headers: { opts: string } },
    ];
    expect(url).toBe('/api/documents/doc/tabs/tab%201/ai-draw');
    expect(init).toMatchObject({ method: 'POST', body: '{"prompt":"p"}', signal });
    expect(JSON.parse(init.headers.opts)).toMatchObject({
      share: 'share',
      body: true,
      extra: { 'X-Livediagram-Client': 'editor' },
    });
    api.fetch.mockResolvedValueOnce(ok({ changeset: { id: 'cs' } }));
    await applyAiDraw('u', 'doc', 't', null, {
      operations: [],
      base: { rev: 1, elements: {} },
      summary: 's',
    });
    expect(api.fetch.mock.calls[1]![0]).toBe('/api/documents/doc/tabs/t/ai-draw/apply');
  });

  it('throws a named refusal with its words', async () => {
    api.fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: 'ai_draw_held', message: 'Someone is working on it.' }),
        {
          status: 409,
        },
      ),
    );
    await expect(
      applyAiDraw('u', 'doc', 't', null, {
        operations: [],
        base: { rev: 1, elements: {} },
        summary: '',
      }),
    ).rejects.toMatchObject({
      name: 'AiRefusal',
      code: 'ai_draw_held',
      message: 'Someone is working on it.',
    });
  });
});

function Row(props: Parameters<typeof useAiDrawTool>[0]) {
  useAiDrawTool(props);
  return <p>{useAiDrawOffered() ? 'offered' : 'not offered'}</p>;
}

describe('the Tools row', () => {
  it('is published for whoever is offered it, with Sign In for a guest, and says so to the bars', () => {
    const view = render(<Row offered signedIn={false} sync={null} />);
    const last = door.published.at(-1)!;
    expect(last.key).toBe('ai-draw');
    expect(last.items[0]).toMatchObject({ id: 'ai-draw', badges: ['Sign In'] });
    expect(view.getByText('offered')).toBeTruthy();
    view.rerender(<Row offered={false} signedIn sync={null} />);
    expect(door.published.at(-1)!.items).toEqual([]);
    expect(view.getByText('not offered')).toBeTruthy();
    openAiDraw();
    expect(door.asked).toEqual(['ai-draw']);
  });
});
