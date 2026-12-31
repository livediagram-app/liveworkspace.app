// An agent's upload end to end (docs/specs/015-api/mcp-server.md §4.5c, Work Tracker 1632): the MCP's own upload code
// (@liveworkspace/agent-verbs addImage over @liveworkspace/api-client, as upload_image runs it) calling this api's
// handleImages as an API token, over the real media service in this process (test-media-service.ts). A valid PNG,
// sent as base64 or from a public https URL, answers an image id; a changeset places it on a slide; the tab reads it
// back and the picture is served through the document after a reload. And the failure the card reported: something
// that is not the service answering its URL with a page, which reached the agent as "The api refused it
// (invalid_body)." for a valid PNG.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addImage } from '@liveworkspace/agent-verbs/images/upload';
import { createApiClient } from '@liveworkspace/api-client';
import { getDocument } from '../db';
import { getTabBody, seedTabs } from '../db/tabs';
import { liveDoc } from '../db/test-image-fixtures';
import { clearImageGrantCachesForTests } from '../db/image-grants';
import { parseChangesetRequest } from '../changesets/request';
import { submitChangeset } from '../changesets/submit';
import { clearMediaOwnersForTests } from '../media';
import { mediaServiceFor } from '../test-media-service';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';

const { resolveDocumentGrant } = vi.hoisted(() => ({ resolveDocumentGrant: vi.fn() }));
vi.mock('./document-grant', () => ({ resolveDocumentGrant }));

import { handleImages } from './images';

// A 1 by 1 PNG, whole (signature, IHDR, IDAT, IEND): the kind of small diagnostic picture the report sent.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PNG = Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0));
const WORDS = { list: 'list_images', remove: 'delete_image' };
const OWNER = 'user_ada';

let db: SqliteD1;

beforeEach(() => {
  db = sqliteD1();
  mediaServiceFor(db.env);
  resolveDocumentGrant.mockReset();
  clearMediaOwnersForTests();
  clearImageGrantCachesForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The api as the MCP reaches it: its client's request, handed to handleImages as an API token's. A service binding
// delivers a fixed body with its Content-Length (workerd does; Node's Request leaves the header out), so the request
// is given one here as the api would see it.
const agentApi = () =>
  createApiClient({
    baseUrl: 'https://livedocuments-api/api',
    headers: () => ({ Authorization: 'Bearer lwt_agent' }),
    fetch: async (sent) => {
      const body = await sent.arrayBuffer();
      const headers = new Headers(sent.headers);
      headers.set('Content-Length', String(body.byteLength));
      const url = new URL(sent.url);
      const ctx = makeTestRouteContext(sent.method, `${url.pathname}${url.search}`, {
        owner: OWNER,
        token: { id: 'tok-agent', readOnly: false, name: 'Agent' },
        env: db.env,
      });
      return handleImages({
        ...ctx,
        request: new Request(sent.url, { method: 'POST', headers, body }),
      });
    },
  });

// A public https URL serving the PNG, through the upload's SSRF-safe fetch (its resolver and fetch stood in for).
const publicUrl = {
  resolve: async () => ['93.184.216.34'],
  fetch: async () => new Response(PNG, { headers: { 'Content-Type': 'image/png' } }),
};

async function slideDeck(): Promise<void> {
  liveDoc(db.sql, 'deck', OWNER, 'Deck');
  await seedTabs(db.env, 'deck', [
    {
      id: 'slides',
      name: 'Slides',
      pages: [{ id: 'p1', orientation: 'landscape', kind: 'slide' }],
      elements: [],
    } as never,
  ]);
}

// An image element added to the slide by a changeset, as an agent's change_tabs sends it.
async function place(imageId: string) {
  const parsed = parseChangesetRequest({
    operations: [
      {
        op: 'add',
        element: { id: 'shot', type: 'image', x: 40, y: 40, width: 320, height: 180, imageId },
      },
    ],
  });
  if (!parsed.ok) throw new Error('the changeset did not parse');
  return submitChangeset({
    env: db.env,
    document: (await getDocument(db.env, 'deck'))!,
    tabId: 'slides',
    request: parsed.value,
    dryRun: false,
    author: { id: OWNER, name: 'Agent', color: '#000' },
    teams: null,
    tokenId: 'tok-agent',
    frontDoor: 'Mcp',
  });
}

const placedImageIds = async () => {
  const body = await getTabBody(db.env, 'deck', 'slides');
  const tab = JSON.parse(body!.data) as { elements: { type: string; imageId?: string }[] };
  return tab.elements.filter((e) => e.type === 'image').map((e) => e.imageId);
};

describe('an agent’s upload, placed on a slide', () => {
  it('uploads a valid PNG sent as base64, places it on a slide, and serves it after readback and reload', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const uploaded = await addImage(
      agentApi(),
      { data: PNG_BASE64, name: 'Diagnostic.png' },
      { source: 'mcp', words: WORDS },
    );
    expect(uploaded).toMatchObject({
      name: 'Diagnostic.png',
      width: 1,
      height: 1,
      size: PNG.byteLength,
      deduped: false,
    });
    expect(uploaded.id).toMatch(/^[0-9a-f-]{36}$/);
    // The same picture as a data: URL is the same image.
    const again = await addImage(
      agentApi(),
      { data: `data:image/png;base64,${PNG_BASE64}` },
      { source: 'mcp', words: WORDS },
    );
    expect(again).toMatchObject({ id: uploaded.id, deduped: true });

    await slideDeck();
    const placed = await place(uploaded.id);
    expect(placed.status).toBe(200);
    expect(await placedImageIds()).toEqual([uploaded.id]);

    // A reload: nothing remembered in this isolate, the picture read through the document as a viewer reads it.
    clearMediaOwnersForTests();
    clearImageGrantCachesForTests();
    resolveDocumentGrant.mockResolvedValue({ item: 'deck', level: 'view', tab: null });
    const ctx = makeTestRouteContext('GET', `/api/images/${uploaded.id}?d=deck`, {
      owner: 'viewer',
      env: db.env,
    });
    const served = await handleImages(ctx);
    expect(served.status).toBe(200);
    expect(served.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG);
  });

  it('uploads a valid PNG from a public https URL, named by its file', async () => {
    const uploaded = await addImage(
      agentApi(),
      { url: 'https://images.example.com/shots/screenshot.png' },
      { source: 'mcp', words: WORDS, fetch: publicUrl },
    );
    expect(uploaded).toMatchObject({ name: 'screenshot.png', width: 1, height: 1, deduped: false });
    await slideDeck();
    expect((await place(uploaded.id)).status).toBe(200);
    expect(await placedImageIds()).toEqual([uploaded.id]);
  });
});

describe('the failure found: a page, not the media service, answering its URL', () => {
  // What answered the service's URL in the report is not known here; any answer that is not JSON reaches this path.
  const pageInFront = (status: number) =>
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response('<html><title>Not Allowed</title></html>', {
          status,
          headers: { 'Content-Type': 'text/html' },
        }),
    );

  it.each([
    ['base64', { data: PNG_BASE64 }, {}],
    ['a URL', { url: 'https://images.example.com/shot.png' }, { fetch: publicUrl }],
  ])(
    'tells the agent the image store did not take a valid PNG sent as %s, never invalid_body',
    async (_how, from, options) => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      pageInFront(405);
      const refusal = (await addImage(agentApi(), from, {
        source: 'mcp',
        words: WORDS,
        ...options,
      }).catch((err: unknown) => err)) as Error & { code?: string; status?: number };
      expect(refusal).toMatchObject({ code: 'images_unavailable', status: 503 });
      expect(refusal.message).toMatch(
        /^The image store did not take the picture \(a PNG, 1 by 1, 70 B\).+The picture is not at fault/,
      );
      expect(refusal.message).not.toContain('invalid_body');
      // The owner's log names what really answered: its status, type and first characters.
      expect(logged).toHaveBeenCalledWith('[images] media service answered', 502, {
        error: 'media_unreadable',
        status: 405,
        contentType: 'text/html',
        sample: '<html><title>Not Allowed</title></html>',
      });
    },
  );
});
