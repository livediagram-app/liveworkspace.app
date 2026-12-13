import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import type { CreatePageResponse, KnowledgePageReadResponse } from '@liveknowledge/api-schema';
import { clearImageGrantCachesForTests, documentMayServeImage } from '../db/image-grants';
import { clearMediaOwnersForTests } from '../media';
import { ACCOUNTS_ON, stubAccounts, type FakeAccounts } from '../test-accounts';
import { mediaServiceFor } from '../test-media-service';
import type { DocumentEnv, Env } from '../types';
import { handleImages } from './images';
import { knowledgeKit, OWNER, type Kit, type Who } from './knowledge-test-kit';
import { makeTestRouteContext } from './test-route-context';

// Pictures in a page's Markdown (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a page's Markdown"):
// a gallery id the caller holds is placed, read back as `![alt](<id>)` and kept when written back; one they do not
// hold is refused, on a new page, a write and a suggestion alike; an accepted suggestion places its pictures.

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);
const UNKNOWN = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

let kit: Kit;
let accounts: FakeAccounts;
beforeEach(async () => {
  accounts = stubAccounts();
  kit = await knowledgeKit(ACCOUNTS_ON);
  mediaServiceFor(kit.db.env, { passOn: true });
  clearMediaOwnersForTests();
  clearImageGrantCachesForTests();
});
afterEach(() => vi.unstubAllGlobals());

// A picture in `owner`'s gallery, uploaded as the editor's picker uploads one; `n` makes its bytes its own.
// `team`: into that team's gallery, `owner` one of its joined people.
async function uploaded(owner: string, n = 0, team?: string): Promise<string> {
  const bytes = new Uint8Array([...PNG, n]);
  const path = team ? `/api/images?team=${team}` : '/api/images';
  const ctx = makeTestRouteContext('POST', path, {
    owner,
    accountUserId: owner,
    env: kit.db.env as Env,
    ...(team ? { teams: [{ id: team, name: 'Team', role: 'member' as const }] } : {}),
  });
  const res = await handleImages({
    ...ctx,
    request: new Request(`https://api.test${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'X-Image-Width': '4',
        'X-Image-Height': '3',
      },
      body: bytes,
    }),
  });
  expect(res.status).toBe(200);
  return (await res.json<{ image: { id: string } }>()).image.id;
}

const create = (markdown: string, who: Who = 'agent') =>
  kit.call(who, 'POST', '/api/documents/kb/pages', { title: 'Welcome Email', markdown });
const read = async (tab: string) =>
  (
    await (
      await kit.call('editor', 'GET', `/api/documents/kb/pages/${tab}`)
    ).json<KnowledgePageReadResponse>()
  ).page;
const errorOf = async (res: Response) => await res.json<{ error: string; message: string }>();
const imagesOn = (tab: string) =>
  (
    kit.db.sql.prepare(`SELECT data FROM tabs WHERE id = ?`).get(tab) as
      { data: string } | undefined
  )?.data.match(/"type":"image"/g)?.length ?? 0;

describe('a picture on a new page', () => {
  it('places a gallery picture, reads it back as written, and keeps it through a write', async () => {
    const id = await uploaded(OWNER);
    const res = await create(
      `## What It Looks Like\n\n![The welcome email](${id})\n\nSent on sign-up.`,
    );
    expect(res.status).toBe(201);
    const { page } = await res.json<CreatePageResponse>();
    const first = await read(page.tab);
    expect(first.markdown).toContain(`![The welcome email](${id})`);
    expect(imagesOn(page.tab)).toBe(1);

    const again = await kit.call('agent', 'PUT', `/api/documents/kb/pages/${page.tab}`, {
      markdown: first.markdown,
    });
    expect(again.status).toBe(200);
    expect((await read(page.tab)).markdown).toBe(first.markdown);
    expect(imagesOn(page.tab)).toBe(1);
  });

  it('refuses an id no gallery holds, naming it, and makes no page', async () => {
    const res = await create(`![x](${UNKNOWN})`);
    expect(res.status).toBe(400);
    const body = await errorOf(res);
    expect(body.error).toBe('picture_not_in_gallery');
    expect(body.message).toContain(UNKNOWN);
    expect(body.message).toContain('list_images');
  });

  it('refuses a picture of someone else’s gallery', async () => {
    const theirs = await uploaded('user_x');
    const res = await create(`![x](${theirs})`);
    expect((await errorOf(res)).error).toBe('picture_not_in_gallery');
  });

  it("places a teammate's picture from the team's gallery, through the agent's token", async () => {
    accounts.teams.set('team_1', [
      { userId: OWNER, status: 'joined', role: 'member' },
      { userId: 'user_t', status: 'joined', role: 'admin' },
    ] as never);
    const teams = await uploaded('user_t', 3, 'team_1');
    const res = await create(`![The team's logo](${teams})`);
    expect(res.status).toBe(201);
    const { page } = await res.json<CreatePageResponse>();
    expect((await read(page.tab)).markdown).toContain(`![The team's logo](${teams})`);
    // A team they are not in is someone else's gallery.
    accounts.teams.set('team_2', [{ userId: 'user_t', status: 'joined', role: 'admin' }] as never);
    const other = await uploaded('user_t', 4, 'team_2');
    expect((await errorOf(await create(`![x](${other})`))).error).toBe('picture_not_in_gallery');
  });

  it('leaves an address the api does not fetch as the words it was written as', async () => {
    const res = await create('![x](https://example.com/x.png)');
    expect(res.status).toBe(201);
    const { page } = await res.json<CreatePageResponse>();
    expect(imagesOn(page.tab)).toBe(0);
  });

  it('says images are unavailable on a server with no image store', async () => {
    (kit.db.env as Env).MEDIA_KEY = undefined;
    const res = await create(`![x](${UNKNOWN})`);
    expect(res.status).toBe(503);
    expect((await errorOf(res)).error).toBe('images_unavailable');
  });
});

describe('a picture the image store cannot answer for', () => {
  it('is refused as images unavailable, nothing written', async () => {
    vi.stubGlobal('fetch', async () => new Response('down', { status: 500 }));
    const res = await create(`![x](${UNKNOWN})`);
    expect(res.status).toBe(503);
    expect((await errorOf(res)).error).toBe('images_unavailable');
  });
});

describe('a picture in a write', () => {
  it('places a new picture on a page and refuses an unknown one', async () => {
    const id = await uploaded(OWNER);
    const put = (markdown: string) =>
      kit.call('agent', 'PUT', '/api/documents/kb/pages/holidays', { markdown, mode: 'append' });
    expect((await put(`![Calendar](${id})`)).status).toBe(200);
    expect((await read('holidays')).markdown).toContain(`![Calendar](${id})`);
    const refused = await put(`![x](${UNKNOWN})`);
    expect(refused.status).toBe(400);
    expect((await errorOf(refused)).error).toBe('picture_not_in_gallery');
  });
});

describe('a picture in a suggestion', () => {
  const suggest = (after: string, who: Who = 'participant-agent') =>
    kit.call(who, 'POST', '/api/documents/kb/pages/holidays/suggestions', {
      reason: 'Show the calendar',
      after,
    });

  it('is checked as the suggesting person when made, and placed when accepted', async () => {
    const refused = await suggest(`![x](${UNKNOWN})`);
    expect(refused.status).toBe(400);
    expect((await errorOf(refused)).error).toBe('picture_not_in_gallery');
    // The editor's picture is not the participant's to place.
    const editors = await uploaded(OWNER, 1);
    expect((await errorOf(await suggest(`![x](${editors})`))).error).toBe('picture_not_in_gallery');

    const id = await uploaded('user_p', 2);
    const made = await suggest(`![Calendar](${id})`);
    expect(made.status).toBe(201);
    const { suggestion } = await made.json<{ suggestion: { id: string } }>();
    const accepted = await kit.call(
      'editor',
      'POST',
      `/api/documents/kb/suggestions/${suggestion.id}/accept`,
    );
    expect(accepted.status).toBe(200);
    expect((await read('holidays')).markdown).toContain(`![Calendar](${id})`);
  });

  // The Participant is no teammate and never writes to the page themselves: their suggestion claims their own
  // pictures (images.md "Placement grants", a Participant's placement claim), so the page serves the picture to
  // whoever reads it once accepted, not only to the Participant.
  it('is served, once accepted, to everyone who reads the page', async () => {
    const id = await uploaded('user_p', 5);
    const made = await suggest(`![Calendar](${id})`);
    expect(made.status).toBe(201);
    const { suggestion } = await made.json<{ suggestion: { id: string } }>();
    // Not placed yet: the claim alone serves nothing.
    expect(imagesOn('holidays')).toBe(0);
    await kit.call('editor', 'POST', `/api/documents/kb/suggestions/${suggestion.id}/accept`);
    expect(await documentMayServeImage(kit.db.env as unknown as DocumentEnv, 'kb', id)).toBe(true);
    for (const who of ['editor', 'participant', 'viewer'] as const) {
      const res = await kit.call(who, 'GET', '/api/documents/kb/pages/holidays');
      expect(res.status, who).toBe(200);
      const { page } = await res.json<KnowledgePageReadResponse>();
      expect(page.markdown, who).toContain(`![Calendar](${id})`);
    }
  });
});
