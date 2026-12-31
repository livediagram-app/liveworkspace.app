'use client';
// The Favicon window (docs/specs/040-publishing/publishing.md "Site Pictures"): the icon in two browser tabs, light and
// dark, then where it comes from: automatic, one of the site's pictures, or one uploaded.
import { useId, useState } from 'react';
import { setFavicon, type Site } from '@livesites/design/site';
import { siteNameOf } from '@livesites/site-build';
import { useImageGallery } from '@/hooks/ui/useImageGallery';
import { track } from '@/lib/telemetry';
import { PictureCrop } from '@/components/site/pictures/PictureCrop';
import { PictureProblem } from '@/components/site/pictures/PictureProblem';
import { SettingImagePicker } from '@/components/site/pictures/SettingImagePicker';
import { parseSitePicture } from '@/components/site/pictures/site-pictures';
import { usePictureIntake } from '@/components/site/pictures/usePictureIntake';
import { FaviconImage, InitialFavicon } from './FaviconImage';
import {
  AllPictures,
  ChoicesLabel,
  PictureChoice,
  ShownPicture,
  UploadButton,
} from './PictureChoices';
import { PictureWindow } from './PictureWindow';
import { fileSizeWords, offeredPictures, sitePictureChoices, withUploaded } from './picture-words';

export type PictureWindowProps = {
  site: Site;
  commit: (fn: (site: Site) => Site) => void;
  ownerId: string;
  siteId: string;
  /** In a workbench: no gallery to choose from, only an upload. */
  uploadOnly: boolean;
  anchor: HTMLElement | null;
  onClose: () => void;
};

// A browser's own tab strip, light and dark, whatever the editor's appearance: colours of theirs, never the app's.
const TABS = [
  { name: 'Light', strip: '#dee1e6', tab: '#ffffff', ink: '#1f2328', mark: '#5f6368' },
  { name: 'Dark', strip: '#202124', tab: '#3c4043', ink: '#e8eaed', mark: '#9aa0a6' },
] as const;

export function FaviconWindow({
  site,
  commit,
  ownerId,
  siteId,
  uploadOnly,
  anchor,
  onClose,
}: PictureWindowProps) {
  const labels = useId();
  const [picking, setPicking] = useState(false);
  const { gallery, setGallery } = useImageGallery(ownerId, siteId, !uploadOnly);
  const choose = (src: string | null) => {
    commit((s) => setFavicon(s, src));
    track('Element', 'Changed', src ? 'SiteFavicon' : 'SiteFaviconAutomatic');
  };
  const intake = usePictureIntake({
    kind: 'favicon',
    ownerId,
    siteId,
    save: (address, _target, uploaded) => {
      setGallery((list) => withUploaded(list, uploaded));
      choose(address);
    },
  });
  const { favicon } = site.settings;
  const choices = sitePictureChoices(site, 'favicon');
  const uploaded = !!favicon && !choices.some((c) => c.src === favicon);
  const file = uploaded
    ? gallery?.find((g) => g.id === parseSitePicture(favicon)?.imageId)
    : undefined;

  if (picking)
    return (
      <SettingImagePicker
        ownerId={ownerId}
        siteId={siteId}
        uploadOnly={uploadOnly}
        onSelect={(image) => {
          setPicking(false);
          intake.takePicked(image);
        }}
        onClose={() => setPicking(false)}
      />
    );
  return (
    <PictureWindow
      title="Favicon"
      line="In the browser tab, from the next publish"
      help="favicon"
      anchor={anchor}
      onClose={onClose}
    >
      <PictureProblem kind="favicon" intake={intake} onChooseAnother={() => setPicking(true)} />
      {intake.crop ? (
        <PictureCrop
          key={intake.crop.url}
          kind="favicon"
          picture={intake.crop}
          busy={intake.busy}
          onUse={intake.saveCrop}
          onCancel={intake.reset}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {TABS.map((t) => (
              <figure key={t.name} data-tab-preview={t.name} className="min-w-0">
                <div className="rounded-lg px-2 pt-2" style={{ background: t.strip }}>
                  <div
                    className="flex h-9 items-center gap-2 rounded-t-lg px-2.5"
                    style={{ background: t.tab, color: t.ink }}
                  >
                    <span className="block size-4 shrink-0 overflow-hidden rounded-[3px]">
                      <FaviconImage site={site} ownerId={ownerId} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs">{siteNameOf(site)}</span>
                    <span aria-hidden className="text-xs" style={{ color: t.mark }}>
                      ×
                    </span>
                  </div>
                </div>
                <figcaption className="pt-1.5 text-center text-xs text-slate-600 dark:text-slate-300">
                  {t.name}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-4">
            <div className="flex flex-col gap-2">
              <ChoicesLabel>Automatic</ChoicesLabel>
              <PictureChoice
                kind="favicon"
                label="Automatic, the Site’s Initial"
                chosen={!favicon}
                disabled={intake.busy}
                onChoose={() => {
                  intake.reset();
                  choose(null);
                }}
              >
                <InitialFavicon site={site} />
              </PictureChoice>
            </div>
            {choices.length > 0 || !uploadOnly ? (
              <div
                role="group"
                aria-labelledby={`${labels}-site`}
                className="flex min-w-0 flex-col gap-2"
              >
                <ChoicesLabel id={`${labels}-site`}>From Your Site</ChoicesLabel>
                <div className="flex flex-wrap gap-2">
                  {offeredPictures(choices, favicon).map((c) => (
                    <PictureChoice
                      key={c.src}
                      kind="favicon"
                      label={c.name}
                      chosen={c.src === favicon}
                      disabled={intake.busy}
                      onChoose={() => intake.takeAddress(c.src, c.name)}
                    >
                      <ShownPicture ownerId={ownerId} src={c.src} />
                    </PictureChoice>
                  ))}
                  {uploadOnly ? null : (
                    <AllPictures
                      kind="favicon"
                      count={gallery?.length ?? null}
                      disabled={intake.busy}
                      onOpen={() => setPicking(true)}
                    />
                  )}
                </div>
              </div>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <ChoicesLabel>Uploaded</ChoicesLabel>
            <div className="flex min-h-10 items-center gap-3">
              {uploaded ? (
                <>
                  <span className="block size-10 shrink-0 overflow-hidden rounded-lg ring-2 ring-brand-600 dark:ring-brand-400">
                    <ShownPicture ownerId={ownerId} src={favicon} />
                  </span>
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="truncate font-medium">
                      {file?.originalName ?? 'Uploaded Picture'}
                    </p>
                    {file ? (
                      <p className="text-[13px] text-slate-600 dark:text-slate-300">
                        {file.width} by {file.height} · {fileSizeWords(file.byteSize)}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : null}
              <UploadButton
                label={uploaded ? 'Replace' : 'Upload a Picture'}
                busy={intake.busy}
                onFile={intake.takeFile}
              />
            </div>
          </div>
        </>
      )}
    </PictureWindow>
  );
}
