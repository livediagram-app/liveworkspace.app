// CI deploys this Worker before the index, so for a while it asks an index from before syncs belonged to spaces
// (liveworkspace/docs/specs/005-drive/drive.md "While a deploy is under way"): one that says nothing of who is in a space,
// and knows no My Work. What it doesn't say is unknown, never a no: the pass fails and is tried again, and the sync
// carries on by itself once the new index answers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env';
import { createIndexApi } from '../index-api';
import {
  FOLDER,
  GOOGLE_USER,
  harness,
  KEY,
  PERSON,
  REDIRECT_URI,
  SPACE,
  type Harness,
} from '../test-support';
import { spaceKey } from './team';

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});

afterEach(() => vi.restoreAllMocks());

/** The harness's index answering who runs a space as the real client reads it from `body`, until `restore`. */
function indexAnswers(body: Record<string, unknown>): () => void {
  const env = {
    INDEX_KEY_DRIVE: 'index-drive-key',
    INDEX: { fetch: async () => Response.json(body) },
  } as unknown as Env;
  const api = createIndexApi(env);
  const { spaceStanding, spaceAccess } = h.index;
  h.index.spaceStanding = api.spaceStanding;
  h.index.spaceAccess = api.spaceAccess;
  return () => Object.assign(h.index, { spaceStanding, spaceAccess });
}

describe('an index from before syncs belonged to spaces', () => {
  it('leaves a moved My Work sync connected and tried again, and it carries on once the new index answers', async () => {
    const item = h.index.addItem({ name: 'A' });
    await h.connect();
    await h.runDue();
    await h.asEarlier();
    const restore = indexAnswers({ mirrored: true, admin: false, included: false });
    const from = h.google.requests.length;
    h.index.edit(item.id, { name: 'A2' });
    await h.pass();
    // Moved, and nothing asked of Google, but neither paused nor stopped: the next pass is set.
    expect(h.store.connection()).toMatchObject({ key: KEY, status: 'error' });
    expect(h.store.team()!.pausedReason).toBeNull();
    expect(h.google.requests.length).toBe(from);
    const retryAt = h.alarm.at;
    expect(retryAt).toBeGreaterThan(h.clock.now());
    restore();
    // Nobody does anything: only the clock moves.
    h.clock.t = retryAt!;
    await h.runDue();
    expect(h.store.connection()!.status).toBe('ok');
    expect(h.fileOf(item.id)!.name).toBe('A2.livediagram');
  });

  it('never pauses a shared My Work for a plan that index read as another kind of space’s', async () => {
    await h.connect();
    await h.runDue();
    const restore = indexAnswers({ mirrored: true, admin: true, included: false });
    await h.pass();
    expect(h.store.team()!.pausedReason).toBeNull();
    expect(h.alarm.at).toBeGreaterThan(h.clock.now());
    restore();
    await h.pass();
    expect(h.store.connection()!.status).toBe('ok');
  });

  it('keeps a team’s sync going for an admin, and waits rather than pausing one it says runs it no more', async () => {
    const space = 'team_1';
    h.index.admins.set(space, new Set([PERSON]));
    const ada = { id: PERSON, name: 'Ada' };
    const code = h.google.consent(GOOGLE_USER);
    await h.mirror.connect(spaceKey(space), ada, code, REDIRECT_URI, FOLDER);
    await h.runDue();
    indexAnswers({ mirrored: true, admin: true, included: true });
    await h.pass();
    expect(h.store.connection()!.status).toBe('ok');
    indexAnswers({ mirrored: true, admin: false, included: true });
    await h.pass();
    expect(h.store.connection()!.status).toBe('error');
    expect(h.store.team()!.pausedReason).toBeNull();
  });

  it('is unknown to the routes too: team_unavailable, never "not an admin"', async () => {
    indexAnswers({ mirrored: true, admin: false, included: false, name: 'Ada' });
    expect(await h.index.spaceAccess(SPACE, PERSON)).toEqual({
      admin: null,
      member: null,
      included: null,
      mirrored: true,
      name: 'Ada',
    });
  });
});
