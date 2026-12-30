import { afterEach, expect, it, vi } from 'vitest';
import { runWithClientName } from '@liveworkspace/mcp-kit/agent-name';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { ApiError, apiJson } from './api';
import { runInTool } from './tool-scope';

afterEach(() => vi.unstubAllGlobals());

// @liveworkspace/mcp-kit tests the client itself (product-api.test.ts); here, what this product binds.
it("calls this product's api under its own headers, and reports a failure for its site by the tool that hit it", async () => {
  const calls: Request[] = [];
  const answer = vi.fn(async (input: Request | string, init?: RequestInit) => {
    calls.push(typeof input === 'string' ? new Request(input, init) : input);
    return new Response('boom', { status: 503 });
  });
  vi.stubGlobal('fetch', answer);
  const env = { API: { fetch: answer }, TELEMETRY_KEY: 'k' } as unknown as Env;
  await expect(
    runWithClientName(
      async () => 'Claude Code',
      () => runInTool('update_document', () => apiJson(env, 'lwt_abc', '/x')),
    ),
  ).rejects.toBeInstanceOf(ApiError);
  const [call, post] = calls;
  expect(call!.url).toBe('https://livedocuments-api/api/x');
  expect(call!.headers.get('X-Livedocuments-Client')).toBe('mcp');
  expect(call!.headers.get('X-Livedocuments-Agent')).toBe('Claude Code');
  expect(await post!.json()).toEqual({
    app: 'livedocuments.app',
    events: [{ category: 'Error', action: 'Api', type: 'Http503.UpdateDocument' }],
  });
});
