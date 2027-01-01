import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Bound } from './bindings';
import {
  imageRoutes,
  OTHER_PNG,
  PNG,
  VIEW,
  type ImageBindings,
  type ImageCallOptions,
} from './image-routes-kit';

// The images route over the real media service (liveworkspace/docs/specs/006-media/media.md): the gallery, uploads and
// deletes go to it, and the byte read keeps the api's own policy (each product's docs/specs/009-elements/images.md):
// the image's owner, or a reader of an item that places the image and may serve it. How the gallery counts what uses a
// picture is `image-usage-suite`, and a Participant's placement claim `image-claims-suite`.
export function describeImageRoutes(
  f: ImageBindings & {
    originalNameOf: Bound<[header: string | null], string | null>;
    ORIGINAL_NAME_MAX: number;
    /** Whether the product opens in a workbench, whose session reads images through its own item only. */
    workbench: boolean;
    /** Whether an upload keeps the tool an API token names (Made by AI). livehuddle's keeps none. */
    toolNames: boolean;
    /** Where the store itself keeps whose each image is once an item has judged it, if it does: its rows as
     *  `{ image_id, owner_id }`. The other products remember it in the Worker, from the upload or the gallery on, so
     *  the owner's next read asks the service for the bytes alone. */
    storedOwners: Bound<[sql: DatabaseSync], unknown[]> | null;
  },
): void {
  const {
    item,
    app,
    otherApp,
    originalNameOf,
    ORIGINAL_NAME_MAX,
    workbench: workbenches,
    storedOwners,
    toolNames,
  } = f;
  describe('the images route', () => {
    const { db, media, call, upload, uploaded, placedIn } = imageRoutes(f);

    it('503 without the media service (a deployment without MEDIA_KEY)', async () => {
      const env = { ...db().env, MEDIA_KEY: undefined };
      expect((await call('GET', '/api/images', { env })).status).toBe(503);
    });

    it('400 listing the gallery with no owner', async () => {
      expect((await call('GET', '/api/images', { owner: null })).status).toBe(400);
    });

    it('uploads to the service and dedupes the same bytes', async () => {
      const first = await upload(PNG);
      expect(first.status).toBe(200);
      const body = await first.json<{
        image: Record<string, unknown> & { id: string };
        deduped: boolean;
      }>();
      expect(body.deduped).toBe(false);
      expect(body.image).toMatchObject({ contentType: 'image/png', width: 4, height: 3 });
      expect(body.image).not.toHaveProperty('app');
      const again = await (await upload(PNG)).json<{ image: { id: string }; deduped: boolean }>();
      expect(again).toMatchObject({ image: { id: body.image.id }, deduped: true });
      if (storedOwners) return;
      // Whose it is was remembered: the owner's own read asks the service for nothing more.
      const before = media().calls.length;
      expect((await call('GET', `/api/images/${body.image.id}`)).status).toBe(200);
      expect(media().calls.slice(before)).toEqual([`GET /app/images/${body.image.id}/bytes`]);
    });

    it("keeps a guest's id in this api: the service holds the guest's images under a hash", async () => {
      const id = await uploaded(PNG, { owner: 'guest-1' });
      const owners = media().sql.prepare('SELECT owner FROM images').all() as { owner: string }[];
      expect(owners).toEqual([{ owner: await f.mediaGuestOwner(`${app}.app`, 'guest-1') }]);
      expect((await call('GET', `/api/images/${id}`, { owner: 'guest-1' })).status).toBe(200);
    });

    it('lists the gallery from every app, remembering each image as the owner’s', async () => {
      const id = await uploaded();
      media()
        .sql.prepare(
          `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES ('from-other', 'user_ada', '${otherApp}.app', 'image/png', 1, 1, 1, 'x', 1)`,
        )
        .run();
      f.clearCaches();
      const res = await call('GET', '/api/images');
      const { images } = await res.json<{ images: { id: string }[] }>();
      expect(images.map((i) => i.id).sort()).toEqual(['from-other', id].sort());
      expect(images[0]).not.toHaveProperty('app');
      if (storedOwners) return;
      const before = media().calls.length;
      expect((await call('GET', '/api/images/from-other')).status).not.toBe(200);
      expect(media().calls.slice(before)).toEqual(['GET /app/images/from-other/bytes']);
    });

    it('refuses an unsupported type or an oversize file without calling the service', async () => {
      const svg = await upload(PNG, {}, { 'Content-Type': 'image/svg+xml' });
      expect(svg.status).toBe(415);
      const big = await call(
        'POST',
        '/api/images',
        {},
        {
          headers: { 'Content-Type': 'image/png', 'Content-Length': String(11 * 1024 * 1024) },
          body: PNG,
        },
      );
      expect(big.status).toBe(413);
      expect(media().calls).toEqual([]);
    });

    it("passes the service's refusals on: a full gallery, bytes that aren't the declared type", async () => {
      await uploaded();
      media().env.IMAGE_MAX_BYTES_PER_OWNER = '1';
      const full = await upload(OTHER_PNG);
      expect(full.status).toBe(403);
      expect(await full.json()).toMatchObject({ error: 'gallery_full', reason: 'bytes', limit: 1 });
      delete media().env.IMAGE_MAX_BYTES_PER_OWNER;
      const fake = await upload(new Uint8Array([1, 2, 3, 4]), { owner: 'user_bob' });
      expect(fake.status).toBe(415);
    });

    it.runIf(toolNames)(
      'keeps the tool an API token names for its upload, and never an editor’s',
      async () => {
        const res = await upload(PNG, { token: { id: 'tok-1' } }, { 'X-Image-Source': 'mcp' });
        const made: { image: { source?: string } } = await res.json();
        expect(made.image.source).toBe('mcp');
        const editor = await upload(OTHER_PNG, {}, { 'X-Image-Source': 'mcp' });
        const edited: { image: { source?: string } } = await editor.json();
        expect(edited.image.source).toBeUndefined();
        const listed = await (
          await call('GET', '/api/images')
        ).json<{
          images: { source?: string }[];
        }>();
        expect(listed.images.map((i) => i.source ?? null).sort()).toEqual(['mcp', null]);
      },
    );

    describe('the hash-only dedupe shortcut', () => {
      const probe = (opts: ImageCallOptions) =>
        upload(new Uint8Array([0]), opts, { 'X-Image-Sha256': sha });
      let sha = '';
      beforeEach(async () => {
        const digest = await crypto.subtle.digest('SHA-256', PNG);
        sha = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      });

      it("answers the owner's own editor from the hash alone", async () => {
        const id = await uploaded();
        const res = await probe({});
        expect(await res.json()).toMatchObject({ image: { id }, deduped: true });
      });

      it.each<[string, ImageCallOptions]>([
        ...(workbenches
          ? [
              [
                'a workbench session',
                { workbench: { [`${item}Id`]: 'd1', ownerId: 'user_ada', sessionId: 's1' } },
              ] as [string, ImageCallOptions],
            ]
          : []),
        ['an API token', { token: { id: 'tok-1' } }],
      ])('never answers %s from the hash alone', async (_label, opts) => {
        const id = await uploaded();
        const res = await probe(opts);
        expect(res.status).toBe(415);
        expect(JSON.stringify(await res.json())).not.toContain(id);
      });
    });

    describe('the byte read', () => {
      it('serves the owner, privately and with the stored type', async () => {
        const id = await uploaded();
        const res = await call('GET', `/api/images/${id}`);
        expect(res.status).toBe(200);
        expect(res.headers.get('Content-Type')).toBe('image/png');
        expect(res.headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
        expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
      });

      it('404s an unknown image, and remembers so without asking again', async () => {
        expect((await call('GET', '/api/images/nope')).status).toBe(404);
        expect((await call('GET', '/api/images/nope')).status).toBe(404);
        expect(media().calls).toEqual(['GET /app/images/nope']);
      });

      it('404s a non-owner with no item to read it through', async () => {
        const id = await uploaded();
        expect((await call('GET', `/api/images/${id}`, { owner: 'user_bob' })).status).toBe(404);
      });

      it('serves a reader of an item that places the image and may serve it', async () => {
        const id = await uploaded();
        await placedIn('d1', 'user_ada', 't1', id);
        f.resolveItemGrant.mockResolvedValue(VIEW);
        const res = await call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor' });
        expect(res.status).toBe(200);
      });

      it('serves an image uploaded in another app, asking the service whose it is', async () => {
        media()
          .sql.prepare(
            `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
           VALUES ('from-other', 'user_ada', '${otherApp}.app', 'image/png', 16, 4, 3, 'x', 1)`,
          )
          .run();
        media().objects.set('from-other', { bytes: PNG, contentType: 'image/png' });
        await placedIn('d1', 'user_ada', 't1', 'from-other');
        f.resolveItemGrant.mockResolvedValue(VIEW);
        const res = await call('GET', '/api/images/from-other?d=d1', { owner: 'visitor' });
        expect(res.status).toBe(200);
        // An item that keeps whose its images are learnt this one the first time it judged it.
        if (storedOwners)
          expect(storedOwners(db().sql)).toEqual([
            { image_id: 'from-other', owner_id: 'user_ada' },
          ]);
      });

      it('404s a readable item that places the image but may not serve it', async () => {
        const id = await uploaded();
        await placedIn('d2', 'user_mallory', 't2', id);
        f.resolveItemGrant.mockResolvedValue(VIEW);
        const res = await call('GET', `/api/images/${id}?d=d2`, { owner: 'visitor' });
        expect(res.status).toBe(404);
      });

      // docs/specs/009-elements/images.md "Readers": a Community post's link hidden or off the Community opens nothing,
      // its images too.
      it("404s through a Community post's link once the post no longer opens the item", async () => {
        const id = await uploaded();
        const post = { code: 'POST', open: true };
        const asked: string[] = [];
        const env = {
          ...db().env,
          [f.room]: {
            idFromName: (name: string) => name,
            get: () => ({
              servesImage: async () => true,
              community: async () => {
                asked.push('community');
                return post;
              },
            }),
          },
        };
        const read = (shareCode: string | null) => {
          f.resolveItemGrant.mockResolvedValue({
            ...VIEW,
            shareCode,
          });
          return call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor', env });
        };
        expect((await read('POST')).status).toBe(200);
        post.open = false;
        expect((await read('POST')).status).toBe(404);
        // Another link of the item still reads; a read with no link never asks about the post.
        expect((await read('OTHER')).status).toBe(200);
        asked.length = 0;
        expect((await read(null)).status).toBe(200);
        expect(asked).toEqual([]);
      });

      // docs/specs/013-workspace/workbench-embeds.md: a workbench session reads images through its own item
      // only, never by owning them, so it cannot walk its owner's gallery by id.
      describe.runIf(workbenches)('under a workbench session', () => {
        const workbench = { scope: item, [`${item}Id`]: 'd1', ownerId: 'user_ada' };

        it('skips the owner shortcut and refuses any item but its own', async () => {
          const id = await uploaded();
          expect((await call('GET', `/api/images/${id}`, { workbench })).status).toBe(404);
          f.resolveItemGrant.mockResolvedValue(VIEW);
          expect((await call('GET', `/api/images/${id}?d=d2`, { workbench })).status).toBe(404);
          expect(f.resolveItemGrant).not.toHaveBeenCalled();
        });

        it('serves an image its own item serves', async () => {
          const id = await uploaded();
          await placedIn('d1', 'user_ada', 't1', id);
          f.resolveItemGrant.mockResolvedValue(VIEW);
          expect((await call('GET', `/api/images/${id}?d=d1`, { workbench })).status).toBe(200);
        });
      });
    });

    describe('DELETE', () => {
      it("refuses another owner's image", async () => {
        const id = await uploaded();
        expect((await call('DELETE', `/api/images/${id}`, { owner: 'user_bob' })).status).toBe(403);
        expect(media().objects.has(id)).toBe(true);
      });

      it("deletes the owner's image from the service and forgets it here", async () => {
        const id = await uploaded();
        const res = await call('DELETE', `/api/images/${id}`);
        expect(await res.json()).toEqual({ ok: true });
        expect(media().objects.has(id)).toBe(false);
        expect((await call('GET', `/api/images/${id}`)).status).toBe(404);
      });

      it('is idempotent: ok when the image is already gone', async () => {
        expect(await (await call('DELETE', '/api/images/gone')).json()).toEqual({ ok: true });
      });
    });
  });

  // A file's own name rides a header, percent-encoded by the editor: a header is Latin-1 only.
  describe('originalNameOf', () => {
    it('decodes an encoded name, keeps an older raw one, and caps the length', () => {
      const screenshot = 'Screenshot 2026-10-10 at 9.41.02 AM.png';
      expect(originalNameOf(encodeURIComponent(screenshot))).toBe(screenshot);
      expect(originalNameOf(encodeURIComponent('diagram 図 😀.png'))).toBe('diagram 図 😀.png');
      expect(originalNameOf('100% done.png')).toBe('100% done.png');
      expect(originalNameOf(null)).toBeNull();
      expect(Array.from(originalNameOf(encodeURIComponent('😀'.repeat(500)))!)).toHaveLength(
        ORIGINAL_NAME_MAX,
      );
    });
  });
}
