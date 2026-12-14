import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  KnowledgeAgentContextResponse,
  KnowledgeSettingsResponse,
} from '@liveknowledge/api-schema';
import type { AiEditing } from '@liveknowledge/knowledge';
import { settingChangeOf } from '@liveworkspace/index-app';
import { aiEditingChange, carriedKnowledgeSettings } from '../knowledge/ai-editing-audit';
import { aiEditingRefusal } from './knowledge-settings-routes';
import { knowledgeKit, OWNER, type Kit } from './knowledge-test-kit';

// An Editor's agent changing AI Editing on its person's request (docs/specs/030-knowledgebase/ai-editing.md "Who sets
// it", Work Tracker 1657): what it may set, why it is refused, what History records, and that the next context read
// and the next write follow at once.
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

afterEach(() => vi.restoreAllMocks());

const SETTINGS = '/api/documents/kb/knowledge-settings';

/** What History will hear of this knowledgebase: its setting changes, as the drain sends them. */
const changesOf = (kit: Kit, id = 'kb') =>
  (
    kit.db.sql
      .prepare(
        "SELECT key FROM outbox WHERE document_id = ? AND kind = 'setting_changed' ORDER BY id",
      )
      .all(id) as { key: string }[]
  ).map((r) => {
    const event = settingChangeOf(r.key)!;
    return { actorId: event.actorId, agent: event.agent ?? null, setting: event.setting };
  });

const quiet = () => vi.spyOn(console, 'info').mockImplementation(() => {});

describe('an Editor’s agent sets AI Editing', () => {
  it.each<[AiEditing, boolean | undefined, string]>([
    ['suggest', undefined, 'Suggest Edits Only'],
    ['unverified', undefined, 'Edit Unverified Pages'],
    ['any', undefined, 'Edit Any Page'],
    ['any', true, 'Edit Any Page, Remove Verification When AI Edits'],
  ])('to %s (switch %s), in History as the agent for its person', async (level, unverifies, to) => {
    quiet();
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'unverified' });
    const before = changesOf(kit).length;
    const res = await kit.call('agent', 'PUT', SETTINGS, {
      aiEditing: level,
      ...(unverifies === undefined ? {} : { aiEditUnverifies: unverifies }),
    });
    expect(res.status).toBe(200);
    const answer = await res.json<KnowledgeSettingsResponse>();
    expect(answer.knowledgeSettings.aiEditing ?? 'suggest').toBe(level);
    expect(answer.was?.aiEditing).toBe('unverified');
    const changes = changesOf(kit).slice(before);
    if (level === 'unverified') {
      // The same level again changes nothing in effect and records nothing.
      expect(changes).toEqual([]);
      return;
    }
    expect(changes).toEqual([
      {
        actorId: OWNER,
        agent: { name: 'Coding Agent', via: 'mcp' },
        setting: { name: 'AI Editing', to, from: 'Edit Unverified Pages' },
      },
    ]);
  });

  it('records a person’s own change as theirs, and nothing for the period alone', async () => {
    quiet();
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    await kit.call('editor', 'PUT', SETTINGS, { reviewEvery: 30 });
    await kit.call('editor', 'PUT', SETTINGS, { aiEditing: 'any' });
    expect(changesOf(kit)).toEqual([
      {
        actorId: OWNER,
        agent: null,
        setting: { name: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' },
      },
    ]);
  });

  it('records nothing when it is refused', async () => {
    quiet();
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    for (const who of ['agent-read-only', 'participant-agent', 'viewer-agent'] as const)
      expect((await kit.call(who, 'PUT', SETTINGS, { aiEditing: 'any' })).status).toBe(403);
    expect(changesOf(kit)).toEqual([]);
  });

  it('says why each refusal is, naming who the connection acts for', async () => {
    quiet();
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    const said = async (who: 'agent-read-only' | 'participant-agent' | 'viewer-agent') =>
      (
        await (
          await kit.call(who, 'PUT', SETTINGS, { aiEditing: 'any' })
        ).json<{
          error: string;
          message: string;
        }>()
      ).message;
    expect(await said('participant-agent')).toContain('acts for a Participant');
    expect(await said('viewer-agent')).toContain('acts for a Viewer');
    expect(await said('agent-read-only')).toContain('read-only');
  });

  it('is read by the next get_context and obeyed by the next write, at once', async () => {
    quiet();
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    const context = async () =>
      (
        await (
          await kit.call('agent', 'GET', '/api/documents/kb/context')
        ).json<KnowledgeAgentContextResponse>()
      ).aiEditing;
    const write = () =>
      kit.call('agent', 'PUT', '/api/documents/kb/pages/holidays', { markdown: 'Agent wrote.' });
    const refused = await write();
    expect(refused.status).toBe(409);
    // The refusal points to the setting, for when the person asks (Work Tracker 1657).
    expect((await refused.json<{ message: string }>()).message).toContain('set_ai_editing');
    await kit.call('agent', 'PUT', SETTINGS, { aiEditing: 'any' });
    expect(await context()).toBe('any');
    expect((await write()).status).toBe(200);
    await kit.call('agent', 'PUT', SETTINGS, { aiEditing: 'suggest' });
    expect(await context()).toBe('suggest');
    expect((await write()).status).toBe(409);
  });
});

describe('a knowledgebase made at a level', () => {
  const make = (kit: Kit, who: 'agent' | 'editor', id: string, aiEditing?: AiEditing) =>
    kit.call(who, 'POST', '/api/documents', {
      id,
      name: id,
      ...(aiEditing ? { knowledgeSettings: { aiEditing } } : {}),
      tabs: [],
    });

  it('records the level its agent chose, and nothing for the default', async () => {
    const kit = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    expect((await make(kit, 'agent', 'kb-any', 'any')).status).toBe(201);
    expect(changesOf(kit, 'kb-any')).toEqual([
      {
        actorId: OWNER,
        agent: { name: 'Coding Agent', via: 'mcp' },
        setting: { name: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' },
      },
    ]);
    expect((await make(kit, 'agent', 'kb-plain')).status).toBe(201);
    expect((await make(kit, 'agent', 'kb-suggest', 'suggest')).status).toBe(201);
    expect(changesOf(kit, 'kb-plain')).toEqual([]);
    expect(changesOf(kit, 'kb-suggest')).toEqual([]);
  });
});

describe('who may, as the route decides it', () => {
  const editor: { personRole: 'edit'; scopes: ('read' | 'suggest' | 'write')[] } = {
    personRole: 'edit',
    scopes: ['read', 'suggest', 'write'],
  };

  it('refuses a workbench session, and leaves a person to the role gate', () => {
    expect(aiEditingRefusal({ workbench: {} as never, token: null }, editor)?.code).toBe(
      'needs_a_person',
    );
    expect(aiEditingRefusal({ token: null }, { personRole: 'view', scopes: null })).toBeNull();
    expect(
      aiEditingRefusal({ token: { id: 't' } }, { ...editor, scopes: [...editor.scopes] }),
    ).toBe(null);
    expect(
      aiEditingRefusal({ token: { id: 't' } }, { personRole: 'edit', scopes: ['read'] })?.code,
    ).toBe('ai_editing_needs_write');
  });

  it('carries a create’s level from a person or a full token, never a read-only token or a workbench', () => {
    const sent = { aiEditing: 'any', aiEditUnverifies: true };
    expect(carriedKnowledgeSettings(sent, {})).toMatchObject({ aiEditing: 'any' });
    expect(carriedKnowledgeSettings(sent, { token: { readOnly: false } })).toMatchObject({
      aiEditing: 'any',
    });
    expect(carriedKnowledgeSettings(sent, { token: { readOnly: true } })).toEqual({
      reviewEvery: 90,
    });
    expect(carriedKnowledgeSettings(sent, { workbench: {} })).toEqual({ reviewEvery: 90 });
    for (const nothing of [null, 'any', {}, { aiEditing: 'all' }])
      expect(carriedKnowledgeSettings(nothing, {})).toBeNull();
  });

  it('records no change without a person behind it', () => {
    expect(aiEditingChange(null, null, {}, { aiEditing: 'any' }, 1)).toBeNull();
    expect(aiEditingChange(OWNER, null, {}, { aiEditing: 'any' }, 1, 'k')).toEqual({
      key: 'k',
      actorId: OWNER,
      agent: null,
      setting: { name: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' },
      at: 1,
    });
  });
});
