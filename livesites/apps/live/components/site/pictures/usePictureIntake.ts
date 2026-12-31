'use client';
// Taking a picture for the favicon or a social picture (docs/specs/040-publishing/publishing.md "Site Pictures"), shared
// by the Publish panel's windows and Page Settings: a file, a pick from the image picker or one of the site's own is
// measured, then refused as too small, held for a crop, or saved. A file is measured before it is uploaded, so one
// that is refused or cropped never reaches the gallery itself. Nothing is changed until `save`.
import { useEffect, useRef, useState } from 'react';
import { ACCEPTED_IMAGE_TYPES, type ImageSummary } from '@livesites/api-schema';
import {
  pictureFits,
  pictureTooSmall,
  type PictureSize,
  type SitePictureKind,
} from '@livesites/design/site';
import type { CropRect } from '@liveworkspace/workbench/lib/image-crop-math';
import { addImageFileForSite, ImageUploadError, type PickedImage } from '@/lib/upload-image';
import { cropPictureFile, measurePicture } from './picture-file';
import { shownPicture, sitePictureAddress } from './site-pictures';

/** What a picture is for: the site's (null), or the page with this id. */
export type PictureTarget = string | null;

export type MeasuredPicture = PictureSize & { name: string };

export type PictureToCrop = MeasuredPicture & { url: string; target: PictureTarget };

export type PictureIntake = {
  /** Reading, uploading or cropping. */
  busy: boolean;
  tooSmall: (MeasuredPicture & { target: PictureTarget }) | null;
  error: string | null;
  crop: PictureToCrop | null;
  takeFile: (file: File, target?: PictureTarget) => void;
  takePicked: (image: PickedImage, target?: PictureTarget) => void;
  takeAddress: (src: string, name: string, target?: PictureTarget) => void;
  saveCrop: (part: CropRect) => void;
  /** Back to what was there: the crop, the notice and the error put away. */
  reset: () => void;
};

const UNREADABLE = 'That picture couldn’t be read. Choose another.';
const UNCROPPABLE =
  'That picture is on a website that doesn’t let it be cropped here. Upload it instead.';

const NOTHING = { busy: false, tooSmall: null, error: null, crop: null };

export function usePictureIntake({
  kind,
  ownerId,
  siteId,
  save,
}: {
  kind: SitePictureKind;
  ownerId: string | null;
  siteId: string | null;
  /** `uploaded`: the gallery's record of it, when it was uploaded just now. */
  save: (address: string, target: PictureTarget, uploaded?: ImageSummary) => void;
}): PictureIntake {
  const [state, setState] =
    useState<Pick<PictureIntake, 'busy' | 'tooSmall' | 'error' | 'crop'>>(NOTHING);
  // The newest picture asked for: one still being read when another is chosen, or the window closes, is dropped.
  const turn = useRef(0);
  const objectUrl = useRef<string | null>(null);
  const letGo = () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  };
  useEffect(
    () => () => {
      turn.current++;
      letGo();
    },
    [],
  );

  const reset = () => {
    turn.current++;
    letGo();
    setState(NOTHING);
  };

  /** Runs `work` as the newest turn; `mine` says whether it still is. A failure is said, with nothing changed. */
  const run = (work: (mine: () => boolean) => Promise<void>, keep: Partial<typeof state> = {}) => {
    const at = ++turn.current;
    const mine = () => turn.current === at;
    setState({ ...NOTHING, ...keep, busy: true });
    void work(mine).catch((e: unknown) => {
      if (!mine()) return;
      const error = e instanceof ImageUploadError ? e.message : 'Upload failed. Try again.';
      setState((s) => ({ ...s, busy: false, error }));
    });
  };

  const done = (address: string, target: PictureTarget, uploaded?: ImageSummary) => {
    letGo();
    setState(NOTHING);
    save(address, target, uploaded);
  };

  /** A measured picture: refused, held for its crop, or `fits`. */
  const weigh = async (
    picture: MeasuredPicture,
    url: () => Promise<string | null>,
    target: PictureTarget,
    mine: () => boolean,
    fits: () => Promise<void> | void,
  ) => {
    if (pictureTooSmall(kind, picture)) {
      letGo();
      setState({ ...NOTHING, tooSmall: { ...picture, target } });
      return;
    }
    if (pictureFits(kind, picture)) return fits();
    const shown = await url();
    if (!mine()) return;
    setState(
      shown
        ? { ...NOTHING, crop: { ...picture, url: shown, target } }
        : { ...NOTHING, error: UNREADABLE },
    );
  };

  const upload = async (file: File) => {
    if (!ownerId || !siteId) throw new ImageUploadError(UNREADABLE);
    const { image } = await addImageFileForSite(ownerId, siteId, file);
    return { image, address: sitePictureAddress(image.id, siteId) };
  };

  const takeFile = (file: File, target: PictureTarget = null) => {
    letGo();
    run(async (mine) => {
      const known = (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type);
      const url = known ? URL.createObjectURL(file) : null;
      objectUrl.current = url;
      const size = url ? await measurePicture(url) : null;
      if (!mine()) return;
      if (url && size)
        return weigh(
          { ...size, name: file.name },
          async () => url,
          target,
          mine,
          async () => {
            const { image, address } = await upload(file);
            if (mine()) done(address, target, image);
          },
        );
      // A type the browser didn't name, or a file it can't read: the upload's own checks say what it is, or why not.
      const { image, address } = await upload(file);
      if (!mine()) return;
      await weigh(
        { width: image.width, height: image.height, name: file.name },
        () => shownPicture(ownerId, address),
        target,
        mine,
        () => done(address, target, image),
      );
    });
  };

  const takePicked = (image: PickedImage, target: PictureTarget = null) => {
    if (!siteId) return;
    const address = sitePictureAddress(image.id, siteId);
    run((mine) =>
      weigh(
        { width: image.width, height: image.height, name: image.originalName ?? 'That picture' },
        () => shownPicture(ownerId, address),
        target,
        mine,
        () => done(address, target),
      ),
    );
  };

  const takeAddress = (src: string, name: string, target: PictureTarget = null) =>
    run(async (mine) => {
      const url = await shownPicture(ownerId, src);
      const size = url ? await measurePicture(url) : null;
      if (!mine()) return;
      if (!size) {
        setState({ ...NOTHING, error: UNREADABLE });
        return;
      }
      await weigh(
        { ...size, name },
        async () => url,
        target,
        mine,
        () => done(src, target),
      );
    });

  const saveCrop = (part: CropRect) => {
    const { crop } = state;
    if (!crop || state.busy) return;
    // The crop stays on the page until its copy is saved, so a failed upload loses nothing.
    run(
      async (mine) => {
        const file = await cropPictureFile(crop.url, part, kind, crop.name);
        if (!mine()) return;
        if (!file) throw new ImageUploadError(UNCROPPABLE);
        const { image, address } = await upload(file);
        if (mine()) done(address, crop.target, image);
      },
      { crop },
    );
  };

  return { ...state, takeFile, takePicked, takeAddress, saveCrop, reset };
}
