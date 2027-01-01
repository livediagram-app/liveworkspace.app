// What the own space's tests share: the picture moves' world, asked as an app's api asks, for each kind of person. Not a
// `.test.ts` file, so vitest doesn't collect it.

import {
  libraryActorOf,
  type LibraryListResponse,
  type MediaListResponse,
} from '@liveworkspace/media';
import worker from '../index';
import { world, type World } from '../picture-moves/testing';

const API = 'https://liveworkspace.app/api/media';

export const ADA = 'user_ada';
export const BEA = 'user_bea';
export const SPACE = 'my_user_ada';
export const OWN = `team:${SPACE}`;

export type Claim = { id: string; name: string; role: 'admin' | 'member'; own?: true };
type Query = Record<string, string | undefined>;

export function ownWorld() {
  const w: World = world();
  const call = (path: string, init: RequestInit, headers: Record<string, string>) =>
    worker.fetch(new Request(`${API}${path}`, { ...init, headers }), w.env);
  const query = (q: Query) =>
    new URLSearchParams(
      Object.entries(q).filter((e): e is [string, string] => e[1] !== undefined),
    ).toString();
  const app = (path: string, q: Query = {}, init: RequestInit = {}, more = {}) =>
    call(`/app${path}?${query(q)}`, init, {
      'X-Media-App': 'livediagram.app',
      Authorization: 'Bearer ld-key',
      ...more,
    });
  const own = async (op: string, ownSpaceId = SPACE, personId = ADA, key = 'index-media-key') => {
    const res = await call(
      '/internal/own-space',
      { method: 'POST', body: JSON.stringify({ personId, ownSpaceId, op }) },
      { 'X-Media-App': 'index', Authorization: `Bearer ${key}` },
    );
    return { status: res.status, body: (await res.json()) as Record<string, never> };
  };
  let seed = 0;
  return {
    ...w,
    app,
    own,
    /** What someone sees of a gallery, by id, or the status that refused them. */
    async sees(owner: string, viewer?: string): Promise<string[] | number> {
      const res = await app('/images', { owner, viewer });
      if (!res.ok) return res.status;
      return ((await res.json()) as MediaListResponse).images.map((i) => i.id).sort();
    },
    async upload(
      owner: string,
      viewer: string | undefined,
      {
        bytes = ++seed,
        name = 'pic.png',
        sha,
      }: { bytes?: number; name?: string; sha?: string } = {},
    ) {
      const body = new Uint8Array(40).fill(bytes);
      body.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const res = await app(
        '/images',
        { owner, viewer },
        { method: 'POST', body },
        {
          'Content-Type': 'image/png',
          'Content-Length': '40',
          'X-Image-Width': '1',
          'X-Image-Height': '1',
          'X-Image-Original-Name': name,
          ...(sha ? { 'X-Image-Sha256': sha } : {}),
        },
      );
      return (await res.json()) as {
        image: { id: string; originalName?: string };
        deduped: boolean;
        error?: string;
      };
    },
    row: (id: string) =>
      w.sql.prepare('SELECT * FROM images WHERE id = ?').get(id) as
        | { owner: string; private_to: string | null; sha256: string; original_name: string | null }
        | undefined,
    async owns(id: string, document?: string): Promise<string | null> {
      const res = await app(`/images/${id}`, { document });
      return res.ok ? ((await res.json()) as { owner: string }).owner : null;
    },
    library: async (route: string, person: string, claims: Claim[], body: object = {}) => {
      const res = await app(
        `/library/${route}`,
        {},
        {
          method: 'POST',
          body: JSON.stringify({ actor: libraryActorOf(person, claims), ...body }),
        },
      );
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    },
    async saved(person: string, claims: Claim[]) {
      const res = await app(
        '/library/list',
        {},
        {
          method: 'POST',
          body: JSON.stringify({ actor: libraryActorOf(person, claims) }),
        },
      );
      return (await res.json()) as LibraryListResponse;
    },
  };
}
export type OwnWorld = ReturnType<typeof ownWorld>;
