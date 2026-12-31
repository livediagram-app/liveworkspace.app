'use client';

// Team Logo and Organisation Logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo", organisations.md
// "The organisation's logo"): one dialog for both. It opens on the logo as it is (or the initials it stands in for)
// with Upload or Replace, Adjust and Remove Logo; a picked picture (PNG, JPEG, WebP or SVG, up to 5 MB, also dropped
// on it), or the logo it has (Adjust), moves to the crop step: the square stage with zoom, Padding and Background
// (accounts.md "Padding and background") above a live preview at the page's 56 px and the sidebar's 24 px, and Save
// Logo keeps the crop over its background as a 256 px square. A wrong or oversized file, and a refusal, say why.

import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { organisationHeroArt } from '@liveworkspace/ui/dialog-hero-art/organisation';
import { teamHeroArt } from '@liveworkspace/ui/dialog-hero-art/team';
import {
  CropPreview,
  CROP_STAGE,
  SquareLogo,
  SquareLogoCropper,
  canvasDraw,
  centredCrop,
  encodeSquareLogo,
  logoFileProblem,
  browserLogoCodec,
  readLook,
  startingFill,
  type Crop,
  type LogoFill,
  type LogoLook,
} from '@liveworkspace/settings-ui/square-logo';
import { teamErrorMessage, type TeamResult } from '../data/teams';
import { MUTED } from '../ui/classes';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { initialsOf } from './team-details';
import { ExplorerHelp } from '../help-articles';

type Picked = { url: string; image: HTMLImageElement; crop: Crop; look: LogoLook; fill: LogoFill };

/** A stored logo's data URL as a Blob, so Adjust opens it the way a picked file opens. */
function dataUrlBlob(url: string): Blob {
  const comma = url.indexOf(',');
  const type = url.slice(5, url.indexOf(';'));
  const bytes = Uint8Array.from(atob(url.slice(comma + 1)), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg';

export function SpaceLogoDialog({
  kind,
  name,
  current,
  onSave,
  onClose,
  onSaved,
}: {
  kind: 'team' | 'space' | 'organisation';
  /** The team's or organisation's name: the preview's label and the initials with no logo. */
  name: string;
  /** The logo now, or null. */
  current: string | null;
  /** Saves a logo, or removes it with null: the host's answer. */
  onSave: (logo: string | null) => Promise<TeamResult<{ logo: string | null }>>;
  onClose: () => void;
  /** After a save or a removal went through: the logo now kept. */
  onSaved: (logo: string | null) => void;
}) {
  const titleId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState<'save' | 'remove' | 'read' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const title = { team: 'Team Logo', space: 'Space Logo', organisation: 'Organisation Logo' }[kind];
  const organisation = kind === 'organisation';

  // The picked picture's object URL goes when it is replaced or the dialog closes.
  useEffect(() => {
    const url = picked?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked?.url]);

  const pick = async (file: Blob | undefined) => {
    if (!file) return;
    setError(null);
    const problem = file instanceof File ? logoFileProblem(file) : null;
    if (problem) return setError(problem);
    setBusy('read');
    try {
      const image = (await browserLogoCodec.decode(file)) as HTMLImageElement;
      const { width, height } = image;
      if (!width || !height) throw new Error('unreadable');
      // Read once here, not per frame: whether it has transparent pixels, its edge's colour, its contrast.
      const look = readLook(image);
      setPicked({
        url: URL.createObjectURL(file),
        image,
        crop: centredCrop({ width, height }, CROP_STAGE),
        look,
        fill: startingFill(look),
      });
    } catch {
      setError('That picture couldn’t be read. Choose another.');
    } finally {
      setBusy(null);
    }
  };

  const finish = async (logo: string | null) => {
    setBusy(logo ? 'save' : 'remove');
    setError(null);
    const result = await onSave(logo);
    setBusy(null);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onSaved(result.value.logo);
    onClose();
  };

  const save = () => {
    if (!picked) return;
    let logo: string;
    try {
      // The image's own size (an SVG with none drew at the box browserLogoCodec gave it), as the stage drew it.
      logo = encodeSquareLogo(canvasDraw(picked.image, CROP_STAGE, picked.crop, picked.fill));
    } catch {
      return setError(
        'That picture is too detailed to keep. Zoom in on part of it, or choose a simpler one.',
      );
    }
    void finish(logo);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setOver(false);
    void pick(e.dataTransfer.files[0]);
  };

  const pictureSize = picked ? { width: picked.image.width, height: picked.image.height } : null;

  return (
    <Dialog onClose={onClose} ariaLabel={title} titleId={titleId} size="sm">
      <HeroDialogHeader
        art={organisation ? organisationHeroArt : teamHeroArt}
        titleId={titleId}
        title={title}
        subtitle={
          picked
            ? 'Drag to move it, zoom or pad it to fit. The rounded square is what shows.'
            : `A square picture for ${name}, at the top of its page and beside its name.`
        }
        help={<ExplorerHelp article={organisation ? 'organisations' : 'teams'} />}
        onClose={onClose}
      />
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        data-logo-file=""
        onChange={(e) => {
          void pick(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <div className="flex flex-col gap-4 px-6 py-4 max-sm:px-4" data-space-logo-dialog={kind}>
        {picked && pictureSize ? (
          <div className="flex flex-col items-center gap-4">
            <SquareLogoCropper
              src={picked.url}
              picture={pictureSize}
              crop={picked.crop}
              onCrop={(crop) => setPicked((p) => (p ? { ...p, crop } : p))}
              fill={picked.fill}
              onFill={(fill) => setPicked((p) => (p ? { ...p, fill } : p))}
              look={picked.look}
              label={`Crop ${name}’s logo`}
            />
            <div
              className="flex w-full items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900/40"
              data-logo-previews=""
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <CropPreview
                  src={picked.url}
                  picture={pictureSize}
                  crop={picked.crop}
                  fill={picked.fill}
                  size={56}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                    <bdi>{name}</bdi>
                  </span>
                  <span className={`text-[11.5px] ${MUTED}`}>Its page</span>
                </span>
              </span>
              <span aria-hidden className="h-10 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex h-8 min-w-0 items-center gap-2 rounded-md bg-brand-100 px-2 dark:bg-brand-500/20">
                  <CropPreview
                    src={picked.url}
                    picture={pictureSize}
                    crop={picked.crop}
                    fill={picked.fill}
                    size={24}
                  />
                  <span className="truncate text-[13px] font-semibold text-brand-800 dark:text-brand-100">
                    <bdi>{name}</bdi>
                  </span>
                </span>
                <span className={`text-[11.5px] ${MUTED}`}>The sidebar</span>
              </span>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={(e) => {
              // Moving over the area's own children fires a leave too.
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
            }}
            onDrop={onDrop}
            data-logo-drop=""
            className={`flex items-center gap-4 rounded-xl border border-dashed p-4 transition-colors duration-micro ${
              over
                ? 'border-brand-400 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/10'
                : 'border-slate-300 bg-slate-50/70 dark:border-slate-600 dark:bg-slate-900/40'
            }`}
          >
            {current ? (
              <SquareLogo src={current} size={56} data-logo-current="" />
            ) : (
              <span
                aria-hidden
                className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm ${
                  organisation
                    ? 'bg-gradient-to-br from-slate-600 to-slate-800 dark:from-slate-500 dark:to-slate-700'
                    : 'bg-gradient-to-br from-brand-500 to-brand-700'
                }`}
              >
                {initialsOf(name)}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className={`text-[12.5px] leading-[18px] ${MUTED}`}>
                {current
                  ? `This is ${name}’s logo. Adjust its padding and background, replace it, or remove it${
                      kind === 'space' ? '' : ` to show the ${kind}’s initials`
                    }.`
                  : 'Drop a picture here, or choose one. PNG, JPEG, WebP or SVG, up to 5 MB.'}
              </span>
              <span className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={current ? 'secondary' : 'primary'}
                  busy={busy === 'read'}
                  disabled={busy !== null && busy !== 'read'}
                  onClick={() => fileRef.current?.click()}
                >
                  {current ? 'Replace' : 'Upload a Picture'}
                </Button>
                {current ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy !== null}
                    data-logo-adjust=""
                    onClick={() => void pick(dataUrlBlob(current))}
                  >
                    Adjust
                  </Button>
                ) : null}
                {current ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    busy={busy === 'remove'}
                    disabled={busy !== null && busy !== 'remove'}
                    data-logo-remove=""
                    onClick={() => void finish(null)}
                  >
                    Remove Logo
                  </Button>
                ) : null}
              </span>
            </span>
          </div>
        )}
        {error ? (
          <p role="alert" className="m-0 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        {picked ? (
          <Button
            size="sm"
            variant="ghost"
            className="mr-auto"
            disabled={busy !== null}
            onClick={() => fileRef.current?.click()}
          >
            Choose Another
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" onClick={onClose}>
          {picked ? 'Cancel' : 'Close'}
        </Button>
        {picked ? (
          <Button
            size="sm"
            busy={busy === 'save'}
            disabled={busy !== null && busy !== 'save'}
            onClick={save}
          >
            Save Logo
          </Button>
        ) : null}
      </DialogFooter>
    </Dialog>
  );
}
