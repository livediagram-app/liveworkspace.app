import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '@livemanage/agent-verbs';
import { fakePeople, PRIYA, SAM } from '@livemanage/agent-verbs/testing';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { buildServer } from './server';

async function connect(level: 'owner' | 'view' = 'owner') {
  const people = fakePeople({ level });
  const sent: Request[] = [];
  const counted: string[] = [];
  const env = {
    API: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        sent.push(request.clone());
        return people.answer(request);
      },
    },
    TELEMETRY_KEY: 'test',
    TELEMETRY: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        counted.push(await new Request(input, init).text());
        return new Response(null, { status: 204 });
      },
    },
  } as unknown as Env;
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const send = mine.send.bind(mine);
  mine.send = (message, options) =>
    send(message, { ...options, authInfo: { token: 'lwt_test', clientId: 'c', scopes: [] } });
  await buildServer(env).connect(theirs);
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(mine);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const [{ text }] = result.content as [{ text: string }];
    return { text, failed: result.isError === true, answer: result.structuredContent };
  };
  return { client, call, people, sent, counted };
}

describe('the livemanage MCP', () => {
  it('lists every tool, each saying whether it only reads', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual(
      TOOLS.map(({ tool }) => tool.mcp.tool).sort(),
    );
    for (const { name, annotations } of tools)
      expect(annotations?.readOnlyHint, name).toBe(/^(find|read|list|preview)_/.test(name));
    expect(client.getInstructions()).toContain('private notes about real people');
  });

  it('answers every tool in the shape it promised', async () => {
    const { call, people } = await connect();
    const done = async (name: string, args: Record<string, unknown> = {}) => {
      const { text, failed, answer } = await call(name, args);
      expect(failed, `${name}: ${text}`).toBe(false);
      return answer as Record<string, unknown>;
    };
    const personId = PRIYA;
    const { record } = await done('add_record', {
      personId,
      kind: 'catchup',
      date: '2026-12-03',
      actions: [{ text: 'Book it' }],
    });
    const { id: recordId, version } = record as { id: string; version: number };
    await done('find_persons');
    await done('list_starters');
    await done('create_person', { name: 'Ada' });
    await done('rename_person', { personId, name: 'Priya' });
    await done('change_person_details', { personId, title: 'Designer' });
    await done('style_person', { personId, colour: 'navy' });
    await done('change_record', { personId, recordId, version, headline: 'Good' });
    await done('list_actions');
    await done('finish_action', { personId, action: 'Book it' });
    await done('change_reminders', { personId, add: ['Course'] });
    const { review } = await done('add_review', {
      personId,
      start: '2026-07-01',
      end: '2026-12-31',
    });
    const held = review as { id: string; version: number };
    await done('change_review', { personId, reviewId: held.id, version: 1, rating: 3 });
    const { id: fileId } = await done('connect_file', { personId, file: 'plan:p1' });
    await done('preview_summary', { personId, recordId });
    await done('read_person', { personId });
    await done('disconnect_file', { personId, fileId });
    await done('delete_review', { personId, reviewId: held.id });
    await done('delete_record', { personId, recordId });
    await done('archive_person', { personId });
    await done('unarchive_person', { personId });
    await done('delete_person', { personId });
    await done('list_trash');
    await done('restore_person', { id: personId });
    expect(people.people.has(personId)).toBe(true);
  });

  it('calls as the person who signed in, and says it is an assistant', async () => {
    const { call, sent } = await connect();
    await call('find_persons');
    expect(sent[0]!.headers.get('Authorization')).toBe('Bearer lwt_test');
    expect(sent[0]!.headers.get('X-Livemanage-Client')).toBe('mcp');
  });

  it('reads someone by their share link, with its code on every call, and refuses another site’s', async () => {
    const { call, sent } = await connect('view');
    const link = 'https://www.livemanage.app/person/shared?s=AB12';
    const { failed, answer } = await call('read_person', { personId: link });
    expect(failed).toBe(false);
    expect(answer).toMatchObject({ id: SAM, name: 'Sam Okafor', yourRole: 'view' });
    const asked = sent.map((r) => [new URL(r.url).pathname, r.headers.get('X-Share-Code')]);
    expect(asked[0]).toEqual(['/api/share/AB12', null]);
    expect(asked.slice(1).every(([, code]) => code === 'AB12')).toBe(true);
    const wrong = await call('read_person', { personId: 'https://example.com/person/shared?s=A' });
    expect(wrong.failed).toBe(true);
    expect(wrong.text).toContain('isn’t the address of a person here');
  });

  it('says no in words, and counts only the name of a tool that worked', async () => {
    const { call, counted } = await connect('view');
    const { failed, text } = await call('rename_person', { personId: PRIYA, name: 'Secret' });
    expect(failed).toBe(true);
    expect(text).toContain('doesn’t allow');
    expect((await call('find_persons', { names: 'x' })).failed).toBe(true);
    expect(counted.join()).not.toContain('RenamePerson');
    await call('read_person', { personId: PRIYA });
    await Promise.resolve();
    expect(counted.join()).toContain('ReadPerson');
    expect(counted.join()).not.toMatch(/Priya|Secret|aaaa1111/);
  });
});
