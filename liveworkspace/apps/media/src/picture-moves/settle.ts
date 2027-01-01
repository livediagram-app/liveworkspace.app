// What happens to each picture of files that moved (liveworkspace/docs/specs/006-media/media.md "Pictures follow their
// file", its table): it moves with them, or their new space gets its own copy, or it stays. Decided from where every file
// that uses it is now, as the index answers, never from the move alone, so a file moved twice or moved back is settled
// for where it is.

import {
  galleryKey,
  isBareOwner,
  personOfGallery,
  teamGalleryOwner,
  teamOfGalleryOwner,
} from '@liveworkspace/media';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import type { ImageRow } from '../images';
import { galleryNamed, NOBODY, type Gallery } from '../own-space/gallery';
import {
  docKey,
  isFollowed,
  joinedOf,
  pairKey,
  placesOf,
  type Doc,
  type Doors,
  type Move,
  type Pair,
  type Place,
} from './ask';
import { moveWhole, placeOne, type Placing } from './place';

type Ref = { app: string; document: string };
/** A picture and everything that uses it. An unconfirmed reference is never a followed file: it only keeps. */
export type Used = { image: ImageRow; refs: Ref[]; pending: boolean };

/** `stopped`: the index or accounts gave no answer, so the caller keeps its place. `failed`: a picture threw. `more`: the
 *  copies ran out. */
export type Settled = {
  moved: number;
  copied: number;
  failed: number;
  stopped: boolean;
  more: boolean;
};
export type Budget = { copies: number };

// A file with no team is in its owner's own space, by the one name that gallery has (galleryKey): a move the index wrote
// before an account was converted says no team where its pictures now name the space.
const galleryOfPlace = (place: Place): string =>
  place.team ? teamGalleryOwner(place.team) : galleryKey(place.owner);

// Whose gallery the index can name: a team's, or an account's own space's. A guest's pictures are under a hash.
const isPlace = (gallery: string): boolean => {
  const space = teamOfGalleryOwner(gallery);
  if (space === null) return false;
  const person = myWorkOwner(space);
  return person === null || person.startsWith('user_');
};

/** The pictures `ids` (a JSON list) with every reference to each. */
export async function usedPictures(env: Env, ids: readonly string[]): Promise<Used[]> {
  if (ids.length === 0) return [];
  const db = env.MEDIA_DB;
  const asked = JSON.stringify(ids);
  const [images, refs, pending] = await db.batch([
    db.prepare('SELECT i.* FROM json_each(?) j CROSS JOIN images i ON i.id = j.value').bind(asked),
    db
      .prepare(
        `SELECT r.image_id AS id, r.app, r.document FROM json_each(?) j CROSS JOIN refs r ON r.image_id = j.value`,
      )
      .bind(asked),
    db
      .prepare(
        `SELECT DISTINCT p.image_id AS id FROM json_each(?) j CROSS JOIN pending_refs p ON p.image_id = j.value`,
      )
      .bind(asked),
  ]);
  const by = new Map<string, Ref[]>();
  for (const r of refs!.results as (Ref & { id: string })[]) {
    const list = by.get(r.id) ?? [];
    list.push({ app: r.app, document: r.document });
    by.set(r.id, list);
  }
  const waiting = new Set((pending!.results as { id: string }[]).map((r) => r.id));
  return (images!.results as ImageRow[]).map((image) => ({
    image,
    refs: by.get(image.id) ?? [],
    pending: waiting.has(image.id),
  }));
}

/** Whether a picture may be given to a gallery, and whether it may leave its own for it. */
export type Verdict = { copy: boolean; leave: boolean };
/** Judges one picture for the files `docs`, all in `place`. `joined`: its owner is a joined member of the team. */
export type Judge = (used: Used, docs: readonly Doc[], place: Place, joined: boolean) => Verdict;

/** Settles `pictures` for the galleries of those of `wanted` that use them. `asksMember`: whether the judge needs to know
 *  if a picture's owner is a member of the team. */
export async function settlePictures(
  env: Env,
  bucket: R2Bucket,
  doors: Doors,
  pictures: readonly Used[],
  wanted: (doc: Doc, place: Place) => boolean,
  asksMember: (used: Used, docs: readonly Doc[], place: Place) => boolean,
  judge: Judge,
  budget: Budget,
  now = Date.now(),
): Promise<Settled> {
  const out: Settled = { moved: 0, copied: 0, failed: 0, stopped: false, more: false };
  const docs = pictures.flatMap((p) => p.refs.filter(isFollowed));
  if (docs.length === 0) return out;
  const places = await placesOf(doors, docs);
  if (!places) return { ...out, stopped: true };

  // Each picture with each gallery its wanted files are in, and all of its files there.
  type Candidate = { used: Used; to: string; place: Place; docs: Doc[] };
  const candidates: Candidate[] = [];
  for (const used of pictures) {
    const galleries = new Map<string, Candidate & { asked: boolean }>();
    for (const doc of used.refs.filter(isFollowed)) {
      const place = places.get(docKey(doc));
      if (!place) continue;
      const to = galleryOfPlace(place);
      const found = galleries.get(to) ?? { used, to, place, docs: [], asked: false };
      found.docs.push(doc);
      found.asked ||= wanted(doc, place);
      galleries.set(to, found);
    }
    for (const [to, { asked, ...candidate }] of galleries) {
      if (!asked || to === galleryKey(used.image.owner) || !isPlace(to)) continue;
      candidates.push(candidate);
    }
  }

  const pairs = candidates.flatMap(({ used, place, docs: at }): Pair[] => {
    const person = personOf(used.image);
    return place.team && person && asksMember(used, at, place)
      ? [{ team: place.team, person }]
      : [];
  });
  const members = pairs.length > 0 ? await joinedOf(doors, pairs) : new Set<string>();
  if (!members) return { ...out, stopped: true };

  const galleries = new Map<string, Gallery>();
  for (const { to } of candidates) {
    if (!galleries.has(to)) galleries.set(to, await galleryNamed(env, to));
  }
  const placings = candidates.flatMap((c): Placing[] => {
    const { image, refs, pending } = c.used;
    const person = personOf(image);
    const joined =
      !!c.place.team && !!person && members.has(pairKey({ team: c.place.team, person }));
    const verdict = judge(c.used, c.docs, c.place, joined);
    if (!verdict.copy) return [];
    const goes = verdict.leave && !pending && c.docs.length === refs.length;
    return [{ image, to: galleries.get(c.to)!, docs: c.docs, goes }];
  });
  const whole = await moveWhole(
    env,
    placings.filter((p) => p.goes),
    now,
  );
  out.moved += whole.moved;
  for (const placing of [...whole.rest, ...placings.filter((p) => !p.goes)]) {
    if (budget.copies <= 0) return { ...out, more: true };
    try {
      const placed = await placeOne(env, bucket, placing, now);
      if (placed?.copied) {
        budget.copies -= 1;
        out.copied += 1;
      }
    } catch (error) {
      out.failed += 1;
      console.error('[media] picture not placed', { id: placing.image.id, error: String(error) });
    }
  }
  return out;
}

/** The account whose own a picture is: it came from their personal gallery, or is in the gallery of the space made for
 *  them. Null for a team's, a guest's, and one its gallery let go. */
export const personOf = (image: Pick<ImageRow, 'owner' | 'private_to'>): string | null =>
  (image.private_to !== NOBODY && image.private_to) || personOfGallery(image.owner);

// Those of the galleries `pictures` are in that are somebody's own space's.
async function ownGalleries(env: Env, pictures: readonly Used[]): Promise<Set<string>> {
  const spaces = new Set(pictures.flatMap(({ image }) => teamOfGalleryOwner(image.owner) ?? []));
  if (spaces.size === 0) return new Set();
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT DISTINCT o.space_id AS id FROM json_each(?) j CROSS JOIN own_spaces o ON o.space_id = j.value`,
  )
    .bind(JSON.stringify([...spaces]))
    .all<{ id: string }>();
  return new Set(results.map((r) => teamGalleryOwner(r.id)));
}

/** Settles a page of moves. */
export async function settleMoves(
  env: Env,
  bucket: R2Bucket,
  doors: Doors,
  moves: readonly Move[],
  budget: Budget,
): Promise<Settled> {
  // Each file's galleries left, with when: all its moves in the page.
  const left = new Map<string, { gallery: string; at: number }[]>();
  for (const { doc, from, at } of moves) {
    const list = left.get(docKey(doc)) ?? [];
    list.push({ gallery: galleryOfPlace(from), at });
    left.set(docKey(doc), list);
  }
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT DISTINCT r.image_id AS id FROM json_each(?) d CROSS JOIN refs r
      ON r.app = json_extract(d.value, '$[0]') AND r.document = json_extract(d.value, '$[1]')`,
  )
    .bind(JSON.stringify(moves.map((m) => [m.doc.app, m.doc.document])))
    .all<{ id: string }>();
  // A picture of a gallery the file left. It was there by then (or came with a file since): one added to that gallery
  // later is no part of what moved.
  const leftBehind = ({ image }: Used, docs: readonly Doc[]) =>
    docs.some((d) =>
      left
        .get(docKey(d))
        ?.some(
          (l) =>
            l.gallery === galleryKey(image.owner) && (image.arrived_at || image.created_at <= l.at),
        ),
    );
  const total: Settled = { moved: 0, copied: 0, failed: 0, stopped: false, more: false };
  const ids = results.map((r) => r.id);
  for (let i = 0; i < ids.length; i += PICTURES_PAGE) {
    const used = await usedPictures(env, ids.slice(i, i + PICTURES_PAGE));
    const own = await ownGalleries(env, used);
    const page = await settlePictures(
      env,
      bucket,
      doors,
      used,
      (doc) => left.has(docKey(doc)),
      (used, docs) => !leftBehind(used, docs),
      (used, docs, _place, joined) => {
        const from = leftBehind(used, docs);
        const { owner, private_to, arrived_at } = used.image;
        // A team keeps what was uploaded to it: only its admins take pictures out of its gallery. Somebody's own space
        // doesn't: a picture leaves it with its file, as it left their personal gallery.
        const mayLeave = isBareOwner(owner) || !!private_to || own.has(owner) || !!arrived_at;
        return { copy: from || joined, leave: from && mayLeave };
      },
      budget,
    );
    total.moved += page.moved;
    total.copied += page.copied;
    total.failed += page.failed;
    if (page.stopped || page.more) return { ...total, stopped: page.stopped, more: page.more };
  }
  return total;
}

// Pictures looked at together.
export const PICTURES_PAGE = 100;
