import { describe, expect, it } from 'vitest';
import type { KnowledgeSettingsResponse } from '@liveknowledge/api-schema';
import type { VerbContext } from '../define';
import { contextOf, DOC_A, fakeApi } from '../testing/fake-api';
import {
  aiEditingAnswer,
  aiEditingWriteOf,
  createAiEditingShape,
  mcpSetAiEditing,
} from '../mcp/ai-editing-tool';
import { mcpCreateDocument, mcpWritePage } from './mcp-tools';
import { aiEditingSet } from './ai-editing';
import { documentCreate } from './lifecycle';

// set_ai_editing and `liveknowledge ai-editing` (docs/specs/030-knowledgebase/ai-editing.md "For agents", Work
// Tracker 1657): what each sends, what each answers, and what its words tell a model about when to use it.

const base = `/documents/${DOC_A}`;

function setup(answer: KnowledgeSettingsResponse | (() => Response)) {
  const sent: { method: string; path: string; body: unknown }[] = [];
  const record = async (request: Request) => {
    const text = await request.text();
    sent.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: text ? (JSON.parse(text) as unknown) : null,
    });
    if (typeof answer === 'function') return answer();
    return Response.json(
      request.method === 'POST' ? { document: { id: 'new-1', name: 'H', tabs: [] } } : answer,
    );
  };
  const api = fakeApi({
    [base]: { document: { id: DOC_A, name: 'Handbook' } },
    [`${base}/knowledge-settings`]: record,
    '/documents': record,
  });
  return { ctx: contextOf(api) as unknown as VerbContext, sent };
}

describe('the answer', () => {
  it.each([
    ['suggest', undefined, 'Suggest Edits Only'],
    ['unverified', undefined, 'Edit Unverified Pages'],
    ['any', undefined, 'Edit Any Page'],
    ['any', true, 'Edit Any Page, and a rewrite'],
  ] as const)('says the level %s now and before', (level, unverifies, words) => {
    const out = aiEditingAnswer('kb', {
      knowledgeSettings: {
        reviewEvery: 90,
        ...(level === 'suggest' ? {} : { aiEditing: level }),
        ...(unverifies ? { aiEditUnverifies: true } : {}),
      },
      was: { reviewEvery: 90, aiEditing: 'unverified' },
    });
    expect(out).toMatchObject({
      documentId: 'kb',
      ai_editing: level,
      ai_edit_unverifies: unverifies === true,
      was: 'unverified',
      changed: level !== 'unverified' || unverifies === true,
    });
    expect(out.next).toContain(words);
    expect(out.ai_editing_allows).toEqual(expect.any(String));
  });

  it('says nothing changed when it was already so', () => {
    const same = aiEditingAnswer('kb', {
      knowledgeSettings: { reviewEvery: 90 },
      was: { reviewEvery: 90 },
    });
    expect(same).toMatchObject({ changed: false, was: 'suggest', ai_editing: 'suggest' });
    expect(same.next).toContain('nothing changed');
  });

  it('sends the switch only when it is given', () => {
    expect(aiEditingWriteOf({ aiEditing: 'any' })).toEqual({ aiEditing: 'any' });
    expect(aiEditingWriteOf({ aiEditing: 'any', aiEditUnverifies: false })).toEqual({
      aiEditing: 'any',
      aiEditUnverifies: false,
    });
  });
});

describe('the words a model reads', () => {
  it('say to use it only when the person asks, and who may', () => {
    const { description } = mcpSetAiEditing;
    expect(description).toContain('Only when the person asks');
    expect(description).toContain('never on your own');
    expect(description).toContain('Editor');
    expect(description).toContain('History');
    expect(createAiEditingShape.aiEditing.description).toContain('Only when the person asked');
  });

  it('point write_page and create_document to it', () => {
    expect(mcpWritePage.description).toContain('set_ai_editing');
    expect(mcpCreateDocument.description).toContain('set_ai_editing');
    expect(Object.keys(mcpCreateDocument.mcpShapes.input)).toEqual(
      expect.arrayContaining(['aiEditing', 'aiEditUnverifies']),
    );
  });
});

describe('liveknowledge ai-editing', () => {
  it('puts the level and the switch, and prints what changed in CLI words', async () => {
    const { ctx, sent } = setup({
      knowledgeSettings: { reviewEvery: 90, aiEditing: 'any', aiEditUnverifies: true },
      was: { reviewEvery: 90 },
    });
    const out = await aiEditingSet.run!(ctx, { doc: DOC_A, level: 'any', unverifies: 'on' });
    expect(sent).toEqual([
      {
        method: 'PUT',
        path: `/api${base}/knowledge-settings`,
        body: { aiEditing: 'any', aiEditUnverifies: true },
      },
    ]);
    expect(out).toMatchObject({ ai_editing: 'any', was: 'suggest', changed: true });
    expect(out.ai_editing_allows).not.toMatch(/write_page|suggest_edit/);
    expect(aiEditingSet.text!(out)[0]).toBe(
      '~ AI Editing: suggest -> any (unverifies a rewritten page)',
    );
    expect(aiEditingSet.text!({ ...out, ai_edit_unverifies: false })[0]).toBe(
      '~ AI Editing: suggest -> any',
    );
    expect(aiEditingSet.text!({ ...out, changed: false, ai_editing: 'suggest' })[0]).toBe(
      '= AI Editing already suggest',
    );
  });

  it('carries the api’s refusal as it is', async () => {
    const { ctx } = setup(() =>
      Response.json(
        { error: 'ai_editing_needs_editor', message: 'AI Editing is changed by an Editor.' },
        { status: 403 },
      ),
    );
    await expect(aiEditingSet.run!(ctx, { doc: DOC_A, level: 'any' })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('document create --ai-editing sends the level with the create', async () => {
    const { ctx, sent } = setup({ knowledgeSettings: { reviewEvery: 90 } });
    await documentCreate.run!(ctx, { name: 'H', aiEditing: 'unverified' });
    expect(sent[0]!.body).toMatchObject({ knowledgeSettings: { aiEditing: 'unverified' } });
  });
});
