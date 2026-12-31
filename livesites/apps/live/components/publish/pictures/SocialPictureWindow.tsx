'use client';
// The Social Picture window (docs/specs/040-publishing/publishing.md "Site Pictures"): the shared link's card as people
// see it, then where its picture comes from, and the pages that are shared with a picture of their own.
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import {
  pagesWithOwnPicture,
  setPageSocialPicture,
  setSocialPicture,
} from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { useImageGallery } from '@/hooks/ui/useImageGallery';
import { track } from '@/lib/telemetry';
import { PictureCrop } from '@/components/site/pictures/PictureCrop';
import { PictureProblem } from '@/components/site/pictures/PictureProblem';
import { SettingImagePicker } from '@/components/site/pictures/SettingImagePicker';
import { usePictureIntake, type PictureTarget } from '@/components/site/pictures/usePictureIntake';
import type { PictureWindowProps } from './FaviconWindow';
import {
  AllPictures,
  ChoicesLabel,
  PictureChoice,
  ShownPicture,
  UploadButton,
} from './PictureChoices';
import { PictureWindow } from './PictureWindow';
import { SocialThumb } from './SocialThumb';
import {
  offeredPictures,
  otherPagesWords,
  sharedCardWords,
  sitePictureChoices,
  withUploaded,
} from './picture-words';

export function SocialPictureWindow({
  site,
  commit,
  ownerId,
  siteId,
  uploadOnly,
  anchor,
  onClose,
  status,
}: PictureWindowProps & { status: PublishStatus }) {
  const labels = useId();
  // What the image picker is open for: the site's (null) or a page's own.
  const [picking, setPicking] = useState<{ target: PictureTarget } | null>(null);
  const { gallery, setGallery } = useImageGallery(ownerId, siteId, !uploadOnly);
  const save = (src: string | null, target: PictureTarget) => {
    commit((s) => (target ? setPageSocialPicture(s, target, src) : setSocialPicture(s, src)));
    track('Element', 'Changed', target ? 'SitePageSocialPicture' : 'SiteSocialPicture');
  };
  const intake = usePictureIntake({
    kind: 'social',
    ownerId,
    siteId,
    save: (address, target, uploaded) => {
      setGallery((list) => withUploaded(list, uploaded));
      save(address, target);
    },
  });
  const { socialImage } = site.settings;
  const choices = sitePictureChoices(site, 'social');
  const own = pagesWithOwnPicture(site);
  const card = sharedCardWords(site, status);
  const cropPage = site.pages.find((p) => p.id === intake.crop?.target);

  if (picking)
    return (
      <SettingImagePicker
        ownerId={ownerId}
        siteId={siteId}
        uploadOnly={uploadOnly}
        onSelect={(image) => {
          setPicking(null);
          intake.takePicked(image, picking.target);
        }}
        onClose={() => setPicking(null)}
      />
    );
  return (
    <PictureWindow
      title="Social Picture"
      line="On shared links, from the next publish"
      help="socialPicture"
      anchor={anchor}
      onClose={onClose}
    >
      <PictureProblem
        kind="social"
        intake={intake}
        onChooseAnother={(target) => setPicking({ target })}
      />
      {intake.crop ? (
        <div className="flex flex-col gap-2">
          {cropPage ? <ChoicesLabel>For {cropPage.title}</ChoicesLabel> : null}
          <PictureCrop
            key={intake.crop.url}
            kind="social"
            picture={intake.crop}
            busy={intake.busy}
            onUse={intake.saveCrop}
            onCancel={intake.reset}
          />
        </div>
      ) : (
        <>
          <figure
            aria-label="A shared link to the home page"
            data-social-card=""
            className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <SocialThumb ownerId={ownerId} src={socialImage} size="card" />
            <figcaption className="border-t border-slate-200 bg-slate-50 px-3.5 py-2.5 leading-snug dark:border-slate-700 dark:bg-slate-800/60">
              <p className="truncate text-xs text-slate-600 dark:text-slate-300">{card.domain}</p>
              <p className="truncate font-semibold">{card.title}</p>
              {card.description ? (
                <p className="line-clamp-2 text-[13px] text-slate-600 dark:text-slate-300">
                  {card.description}
                </p>
              ) : null}
            </figcaption>
          </figure>
          {choices.length > 0 || !uploadOnly ? (
            <div role="group" aria-labelledby={`${labels}-site`} className="flex flex-col gap-2">
              <ChoicesLabel id={`${labels}-site`}>From Your Site</ChoicesLabel>
              <div className="grid grid-cols-4 gap-2">
                {offeredPictures(choices, socialImage).map((c) => (
                  <PictureChoice
                    key={c.src}
                    kind="social"
                    label={c.name}
                    chosen={c.src === socialImage}
                    disabled={intake.busy}
                    onChoose={() => intake.takeAddress(c.src, c.name)}
                  >
                    <ShownPicture ownerId={ownerId} src={c.src} />
                  </PictureChoice>
                ))}
                {uploadOnly ? null : (
                  <AllPictures
                    kind="social"
                    count={gallery?.length ?? null}
                    disabled={intake.busy}
                    onOpen={() => setPicking({ target: null })}
                  />
                )}
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <UploadButton
              label="Upload a Picture"
              busy={intake.busy}
              onFile={(file) => intake.takeFile(file)}
            />
            {socialImage ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={intake.busy}
                onClick={() => {
                  intake.reset();
                  save(null, null);
                }}
              >
                Use No Picture
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <ChoicesLabel id={`${labels}-pages`}>Pages With Their Own</ChoicesLabel>
            {own.length > 0 ? (
              <ul
                aria-labelledby={`${labels}-pages`}
                className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-700 dark:border-slate-700"
              >
                {own.map((page) => (
                  <li key={page.id} className="flex items-center gap-3 px-3 py-2.5">
                    <SocialThumb ownerId={ownerId} src={page.seo?.image} size="row" />
                    <div className="min-w-0 flex-1 leading-snug">
                      <p className="truncate font-medium">{page.title || 'Untitled'}</p>
                      <p className="text-[13px] text-slate-600 dark:text-slate-300">
                        Its own picture is shared instead
                      </p>
                    </div>
                    <Button
                      size="xs"
                      variant="secondary"
                      aria-label={`Change ${page.title || 'Untitled'}’s Social Picture`}
                      disabled={intake.busy}
                      onClick={() => setPicking({ target: page.id })}
                    >
                      Change
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              {otherPagesWords(site)}
            </p>
          </div>
        </>
      )}
    </PictureWindow>
  );
}
