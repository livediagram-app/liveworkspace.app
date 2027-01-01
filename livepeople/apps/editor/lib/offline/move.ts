// Moving someone between this browser and the account. The new copy is always written before the old one goes.
import type { PersonDTO } from '@livepeople/api-schema';
import { isSignInLapsedError } from '@liveworkspace/workbench/lib/api/sign-in-lapsed';
import { ImageUploadError } from '@liveworkspace/workbench/lib/upload-image';
import { oneConversion } from '@liveworkspace/workbench/lib/offline/one-conversion';
import { steadyCopy } from '@liveworkspace/workbench/lib/offline/steady-copy';
import { writeFile } from '@livepeople/people';
import { API_BASE, ApiError, apiDelete, apiFetch, apiHeaders } from '../api/core';
import { createPerson, type Who } from '../person/client';
import { offlinePhoto, syncedPhoto } from '../person/photo';
import { keepFile, readKept, removeKept } from './kept';
import { fileOf, MemoryPerson } from '@livepeople/person-file';

class StillChangingError extends Error {
  constructor() {
    super('Still saving this person. Try again in a moment.');
    this.name = 'StillChangingError';
  }
}

/** Straight from the server, also while the same id is kept here. */
async function readFromAccount(id: string, who: Who): Promise<PersonDTO> {
  const res = await apiFetch(`${API_BASE}/persons/${encodeURIComponent(id)}`, {
    headers: await apiHeaders(who.id),
  });
  if (!res.ok) throw new ApiError('load person', res.status, null);
  return (await res.json()) as PersonDTO;
}

/** Answers the id they have in the account: the same one, unless another copy already had it. */
export const syncToAccount = (id: string, who: Who): Promise<string> =>
  oneConversion(id, async () => {
    const rec = await readKept(id);
    if (!rec) return id;
    const file = new MemoryPerson(rec.person).file();
    // Before anything is made, so a photo that can't be sent leaves them here whole.
    const photo = await syncedPhoto(who.id, file.details.photo ?? null);
    const ask = { file: { ...file, details: { ...file.details, photo } }, folderId: rec.folderId };
    // The same id, so the address still opens them.
    const synced = await createPerson(who, ask, id).catch(async (err: unknown) => {
      if (!(err instanceof ApiError && err.status === 409)) throw err;
      // Taken: by this same upload where its answer was lost, else by an older copy, which this one must not vanish into.
      const there = await readFromAccount(id, who).catch(() => null);
      return there && writeFile(fileOf(there)) === writeFile(ask.file)
        ? id
        : createPerson(who, ask);
    });
    const now = await readKept(id);
    if (now && now.savedAt !== rec.savedAt) {
      await apiDelete(`${API_BASE}/persons/${synced}?permanent=1`, who.id, { action: 'undo sync' });
      throw new StillChangingError();
    }
    await removeKept(id);
    return synced;
  });

export const takeOffline = (id: string, who: Who): Promise<void> =>
  oneConversion(id, async () => {
    const read = () => readFromAccount(id, who);
    const { person } = await steadyCopy({
      copy: async () => {
        const person = await read();
        return { person, savedAt: person.savedAt };
      },
      savedAtNow: async () => (await read()).savedAt,
      saving: () => false,
      refuse: () => new StillChangingError(),
    });
    const file = fileOf(person);
    const photo = await offlinePhoto(id, file.details.photo, { who });
    await keepFile({ ...file, details: { ...file.details, photo } }, { id, ownerId: who.id });
    try {
      await apiDelete(`${API_BASE}/persons/${id}?permanent=1`, who.id, { action: 'take offline' });
    } catch (err) {
      await removeKept(id);
      throw err;
    }
  });

export function moveFailure(err: unknown): string {
  if (err instanceof StillChangingError) return err.message;
  if (err instanceof ApiError && err.status === 413)
    return 'This person’s file is too large to sync. Your copy is safe in this browser.';
  if (err instanceof ImageUploadError) return err.message;
  if (isSignInLapsedError(err)) return 'Your sign-in has lapsed. Sign in and try again.';
  return 'Could not sync this person. Check your connection and try again.';
}
