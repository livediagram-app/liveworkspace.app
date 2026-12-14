import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import {
  IMAGE_UPLOAD_TICKET_TTL_MS,
  IMAGE_UPLOAD_TICKETS_MAX,
  type UploadTicket,
} from './image-upload-tickets';
import { planNamespace } from './test-plan-namespace';

// An agent's upload URLs (docs/specs/015-api/mcp-server.md §4.5b "A file on disk", Work Tracker 1718), in the plan's
// own SQLite through its RPCs: bound to the plan, taken once, lapsing after IMAGE_UPLOAD_TICKET_TTL_MS, at most
// IMAGE_UPLOAD_TICKETS_MAX waiting.

const PLAN = 'plan-1';
const TICKET: UploadTicket = {
  owner: 'user_ada',
  allowance: JSON.stringify({ pro: false, maxBytes: 1024, itemOwner: null, owner: null }),
  name: 'Main.png',
  source: 'mcp',
};

const rooms = () => planNamespace(() => ({}) as Env);

afterEach(() => vi.useRealTimers());

describe('upload tickets', () => {
  it('answers a ticket once, as it was minted, and never again', async () => {
    const plan = rooms().open(PLAN);
    expect(await plan.room.mintUploadTicket(PLAN, 'hash-1', TICKET)).toBe('minted');
    expect(await plan.room.takeUploadTicket(PLAN, 'hash-1')).toEqual(TICKET);
    expect(await plan.room.takeUploadTicket(PLAN, 'hash-1')).toBeNull();
  });

  it('keeps only the hash, never the secret', async () => {
    const plan = rooms().open(PLAN);
    await plan.room.mintUploadTicket(PLAN, 'hash-1', { ...TICKET, name: null, source: null });
    expect(
      plan.db.prepare('SELECT plan_id, ticket_hash, name, source FROM image_upload_tickets').all(),
    ).toEqual([{ plan_id: PLAN, ticket_hash: 'hash-1', name: null, source: null }]);
    expect(await plan.room.takeUploadTicket(PLAN, 'hash-1')).toMatchObject({
      name: null,
      source: null,
    });
  });

  it('is bound to its plan: another plan finds nothing, and a plan never started is not started', async () => {
    const { open } = rooms();
    await open(PLAN).room.mintUploadTicket(PLAN, 'hash-1', TICKET);
    const other = open('plan-2');
    expect(await other.room.takeUploadTicket('plan-2', 'hash-1')).toBeNull();
    expect(other.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).toEqual(
      [],
    );
    expect(await open(PLAN).room.takeUploadTicket(PLAN, 'hash-1')).toEqual(TICKET);
  });

  it(`lapses after ${IMAGE_UPLOAD_TICKET_TTL_MS / 60_000} minutes, and taking a lapsed one spends it`, async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const plan = rooms().open(PLAN);
    await plan.room.mintUploadTicket(PLAN, 'fresh', TICKET);
    await plan.room.mintUploadTicket(PLAN, 'stale', TICKET);
    vi.setSystemTime(1_000_000 + IMAGE_UPLOAD_TICKET_TTL_MS - 1);
    expect(await plan.room.takeUploadTicket(PLAN, 'fresh')).toEqual(TICKET);
    vi.setSystemTime(1_000_000 + IMAGE_UPLOAD_TICKET_TTL_MS);
    expect(await plan.room.takeUploadTicket(PLAN, 'stale')).toBeNull();
    expect(plan.db.prepare('SELECT COUNT(*) AS n FROM image_upload_tickets').get()).toEqual({
      n: 0,
    });
  });

  it(`refuses past ${IMAGE_UPLOAD_TICKETS_MAX} waiting, and makes room as they lapse`, async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const plan = rooms().open(PLAN);
    for (let i = 0; i < IMAGE_UPLOAD_TICKETS_MAX; i++)
      expect(await plan.room.mintUploadTicket(PLAN, `h${i}`, TICKET)).toBe('minted');
    expect(await plan.room.mintUploadTicket(PLAN, 'one-more', TICKET)).toBe('full');
    await plan.room.takeUploadTicket(PLAN, 'h0');
    expect(await plan.room.mintUploadTicket(PLAN, 'one-more', TICKET)).toBe('minted');
    vi.setSystemTime(1_000_000 + IMAGE_UPLOAD_TICKET_TTL_MS);
    expect(await plan.room.mintUploadTicket(PLAN, 'after', TICKET)).toBe('minted');
    expect(plan.db.prepare('SELECT COUNT(*) AS n FROM image_upload_tickets').get()).toEqual({
      n: 1,
    });
  });
});
