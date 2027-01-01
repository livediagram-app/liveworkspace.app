// A person's photo: put in their space's gallery, or for someone kept Offline, in their own file
// (livepeople/docs/specs/006-person/records.md "Making a person").
import { isKeptPhoto } from '@livepeople/people';
import type { ImageSummary } from '@liveworkspace/api-schema/image-summary';
import { blobToDataUrl, dataUrlToFile } from '@liveworkspace/workbench/lib/blob-data-url';
import {
  cachedDisplayCopy,
  DISPLAY_EDGE_TILE,
  displayCopy,
} from '@liveworkspace/workbench/lib/image-display';
import { createImageUpload, ImageUploadError } from '@liveworkspace/workbench/lib/upload-image';
import { API_BASE, apiFetch, apiHeaders, expectOk } from '../api/core';
import type { AskAs } from './client';

/** Where a photo is going: the gallery of a person's space, of a team, the account's own, or this browser. */
export type PhotoPlace = { personId: string } | { teamId: string | null } | 'browser';

const KEPT_BYTES_MAX = 1_000_000;

const uploaderFor = (place: PhotoPlace) =>
  createImageUpload({
    isOfflineIdSync: () => place === 'browser',
    messages: { images_unavailable: 'Photos aren’t available right now. Try again later.' },
    apiUploadImage: async (ownerId, file) => {
      const headers = new Headers(await apiHeaders(ownerId));
      headers.set('Content-Type', file.contentType);
      headers.set('X-Image-Sha256', file.sha256);
      headers.set('X-Image-Width', String(file.width));
      headers.set('X-Image-Height', String(file.height));
      if (file.originalName)
        headers.set('X-Image-Original-Name', encodeURIComponent(file.originalName));
      const params = new URLSearchParams();
      if (place !== 'browser' && 'personId' in place) params.set('d', place.personId);
      else if (place !== 'browser' && place.teamId) params.set('team', place.teamId);
      const res = await apiFetch(`${API_BASE}/images${params.size ? `?${params}` : ''}`, {
        method: 'POST',
        headers,
        body: file.bytes,
      });
      return expectOk<{ image: ImageSummary; deduped: boolean }>(res, 'upload photo');
    },
  });

const small = async (file: Blob, name: string) => {
  const copy = await displayCopy(file, DISPLAY_EDGE_TILE);
  return new File([copy], name, { type: copy.type });
};

/** A picked photo as the page behind the form shows it, before it is kept anywhere. */
export const draftPhoto = async (file: File): Promise<string> =>
  blobToDataUrl(await small(file, file.name));

/** Keeps a picked photo at `place`, and answers what the person's file calls it. */
export async function keepPhoto(ownerId: string, file: File, place: PhotoPlace): Promise<string> {
  const here = place === 'browser';
  const kept = here ? await small(file, file.name) : file;
  if (here && kept.size > KEPT_BYTES_MAX)
    throw new ImageUploadError('That picture is too large to keep in this browser. Try another.');
  const { image } = await uploaderFor(place).addImageFileForItem(ownerId, 'photo', kept);
  return image.id;
}

/** Someone coming back from Offline: their photo goes to the account's gallery. */
export async function syncedPhoto(ownerId: string, photo: string | null): Promise<string | null> {
  const file = photo && isKeptPhoto(photo) ? dataUrlToFile(photo, 'photo') : null;
  return file ? keepPhoto(ownerId, file, { teamId: null }) : photo;
}

/** Null for one that is gone, or that this reader may not see. */
async function readPhoto(personId: string, photo: string, as: AskAs): Promise<Blob | null> {
  if (isKeptPhoto(photo)) return dataUrlToFile(photo);
  const headers = new Headers(await apiHeaders(as.who.id));
  if (as.shareCode) headers.set('X-Share-Code', as.shareCode);
  if (as.password) headers.set('X-Share-Password', as.password);
  const url = `${API_BASE}/images/${encodeURIComponent(photo)}?d=${encodeURIComponent(personId)}`;
  const res = await apiFetch(url, { headers });
  if (res.status >= 500) throw new Error('photo unavailable');
  return res.ok ? res.blob() : null;
}

/** As small as it is ever shown, read once however many places show it. */
export const shownPhoto = (personId: string, photo: string, as: AskAs): Promise<Blob | null> =>
  cachedDisplayCopy([as.who.id, personId, photo].join('\0'), DISPLAY_EDGE_TILE, () =>
    readPhoto(personId, photo, as),
  );

/** Someone going Offline: their photo goes into their file. */
export async function offlinePhoto(
  personId: string,
  photo: string | null,
  as: AskAs,
): Promise<string | null> {
  const blob = photo && (await shownPhoto(personId, photo, as));
  return blob && blob.size <= KEPT_BYTES_MAX ? blobToDataUrl(blob) : null;
}
