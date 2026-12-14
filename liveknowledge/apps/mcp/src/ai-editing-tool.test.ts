import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { mcpSetAiEditing } from '@liveknowledge/agent-verbs/mcp';

// The wasm rasteriser does not load under Node; none of these tools draws.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import { connectTestClient } from './mcp-test-client';

// set_ai_editing and create_document's aiEditing (docs/specs/030-knowledgebase/ai-editing.md "Who sets it", Work
// Tracker 1657): what each sends the api, what each answers, and a refusal in the api's words.

type Sent = { method: string; path: string; body: Record<string, unknown> | null; agent: string };

async function connect(settings: (body: Record<string, unknown>) => Response) {
  const sent: Sent[] = [];
  const client = await connectTestClient(async (request) => {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api/, '');
    const text = await request.text();
    const body = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    sent.push({
      method: request.method,
      path,
      body,
      agent: request.headers.get('X-Liveknowledge-Client') ?? '',
    });
    if (path.endsWith('/knowledge-settings')) return settings(body ?? {});
    const made = (body ?? {}) as { id?: string; name?: string };
    return Response.json(
      { document: { id: made.id ?? 'kb', name: made.name ?? 'Handbook', tabs: [] } },
      { status: request.method === 'POST' ? 201 : 200 },
    );
  });
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    const [first] = result.content as { type: string; text: string }[];
    return {
      out: (result.structuredContent ?? {}) as Record<string, unknown>,
      text: first?.text ?? '',
      isError: result.isError === true,
    };
  };
  return { sent, call };
}

describe('set_ai_editing', () => {
  it.each([
    ['suggest', undefined],
    ['unverified', undefined],
    ['any', true],
  ] as const)(
    'puts %s through the api as its person, and says what it was',
    async (level, unverifies) => {
      const { sent, call } = await connect((body) =>
        Response.json({
          knowledgeSettings: { reviewEvery: 90, ...body },
          was: { reviewEvery: 90, aiEditing: 'unverified' },
        }),
      );
      const { out, isError } = await call('set_ai_editing', {
        documentId: 'kb',
        aiEditing: level,
        ...(unverifies === undefined ? {} : { aiEditUnverifies: unverifies }),
      });
      expect(isError).toBe(false);
      expect(sent).toEqual([
        {
          method: 'PUT',
          path: '/documents/kb/knowledge-settings',
          body: {
            aiEditing: level,
            ...(unverifies === undefined ? {} : { aiEditUnverifies: true }),
          },
          // The client header names the MCP door, so History says the agent made it (knowledge-client.ts).
          agent: 'mcp',
        },
      ]);
      z.strictObject(mcpSetAiEditing.mcpShapes.output).parse(out);
      expect(out).toMatchObject({
        documentId: 'kb',
        ai_editing: level,
        was: 'unverified',
        changed: level !== 'unverified',
      });
    },
  );

  it('answers a refusal in the api’s words, so the model can tell its person why', async () => {
    const { call } = await connect(() =>
      Response.json(
        {
          error: 'ai_editing_needs_editor',
          message:
            'AI Editing is changed by an Editor of this knowledgebase. This connection acts for a Participant here, so it cannot change it: ask an Editor.',
        },
        { status: 403 },
      ),
    );
    const { isError, text } = await call('set_ai_editing', { documentId: 'kb', aiEditing: 'any' });
    expect(isError).toBe(true);
    expect(text).toContain('acts for a Participant');
  });

  it('refuses a level it does not know before asking the api', async () => {
    const { sent, call } = await connect(() => Response.json({}));
    const { isError } = await call('set_ai_editing', { documentId: 'kb', aiEditing: 'all' });
    expect(isError).toBe(true);
    expect(sent).toEqual([]);
  });
});

describe('create_document with AI Editing', () => {
  it('sends the level and the switch with the create, and nothing when left out', async () => {
    const { sent, call } = await connect(() => Response.json({}));
    await call('create_document', { name: 'Home', aiEditing: 'any', aiEditUnverifies: true });
    await call('create_document', { name: 'Plain' });
    const creates = sent.filter((s) => s.method === 'POST' && s.path === '/documents');
    expect(creates[0]!.body).toMatchObject({
      knowledgeSettings: { aiEditing: 'any', aiEditUnverifies: true },
    });
    expect(creates[1]!.body).not.toHaveProperty('knowledgeSettings');
  });
});
