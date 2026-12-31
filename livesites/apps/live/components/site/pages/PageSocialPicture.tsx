'use client';
// A page's own social picture, in its Page Settings under Search Description (docs/specs/040-publishing/publishing.md
// "Site Pictures"): with none, the site's dimmed and Choose Its Own; with one, its picture, Change and Use the Site's.
// A shared link shows the page's own, then the site's, then words only.
import { useState } from 'react';
import { Button, MenuTreeContext, type MenuTree } from '@liveworkspace/ui';
import { setPageSocialPicture, type Site, type SitePage } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { SocialThumb } from '@/components/publish/pictures/SocialThumb';
import { isOfflineIdSync } from '@/lib/offline/offline-store';
import { track } from '@/lib/telemetry';
import { PictureCrop } from '../pictures/PictureCrop';
import { PictureProblem } from '../pictures/PictureProblem';
import { SettingImagePicker } from '../pictures/SettingImagePicker';
import { usePictureIntake } from '../pictures/usePictureIntake';

// The image picker stands over Page Settings, a menu on a desktop and a sheet on a phone: as a dialog a menu draws.
const OVER_SETTINGS: MenuTree = {
  kind: 'control',
  id: 'page-social-picture',
  closeTree: () => {},
};

export function PageSocialPicture({
  site,
  page,
  commit,
  onPicking,
}: {
  site: Site;
  page: SitePage;
  commit: (fn: (s: Site) => Site) => void;
  /** The image picker opened or closed: Page Settings stays open under it. */
  onPicking?: (open: boolean) => void;
}) {
  const ctx = useOptionalEditorContext();
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const [picking, setPicking] = useState(false);
  const pick = (open: boolean) => {
    setPicking(open);
    onPicking?.(open);
  };
  const save = (src: string | null) => {
    commit((s) => setPageSocialPicture(s, page.id, src));
    track('Element', 'Changed', 'SitePageSocialPicture');
  };
  const intake = usePictureIntake({ kind: 'social', ownerId, siteId, save });
  const own = page.seo?.image;
  const sites = site.settings.socialImage;
  const title = page.title.trim() || 'this page';
  // A shared link shows a picture by its address, which one kept only in this browser has not got.
  const offline = !!siteId && isOfflineIdSync(siteId);
  const line = offline
    ? 'Sync this site to choose a picture for its shared links.'
    : own
      ? `Shared links to ${title} show this picture.`
      : sites
        ? `Shared links to ${title} show the site’s picture.`
        : `Shared links to ${title} show words only.`;
  return (
    <div
      role="group"
      aria-label="Social Picture"
      data-page-social-picture=""
      className="flex flex-col gap-2 rounded-md border border-slate-200 p-2.5 dark:border-slate-700"
    >
      <p className="flex justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        Social Picture
        {own || offline ? null : <span>uses the site’s</span>}
      </p>
      <PictureProblem kind="social" intake={intake} onChooseAnother={() => pick(true)} />
      {intake.crop ? (
        <PictureCrop
          key={intake.crop.url}
          kind="social"
          picture={intake.crop}
          busy={intake.busy}
          onUse={intake.saveCrop}
          onCancel={intake.reset}
        />
      ) : (
        <>
          <div className="flex items-center gap-2.5">
            <SocialThumb ownerId={ownerId} src={own ?? sites} size="row" dimmed={!own} />
            <p className="min-w-0 flex-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
              {line}
            </p>
          </div>
          {ownerId && siteId && !offline ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="xs"
                variant="secondary"
                aria-haspopup="dialog"
                busy={intake.busy}
                onClick={() => pick(true)}
              >
                {own ? 'Change' : 'Choose Its Own'}
              </Button>
              {own ? (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={intake.busy}
                  onClick={() => {
                    intake.reset();
                    save(null);
                  }}
                >
                  Use the Site’s
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {picking && ownerId && siteId ? (
        <MenuTreeContext.Provider value={OVER_SETTINGS}>
          <SettingImagePicker
            ownerId={ownerId}
            siteId={siteId}
            uploadOnly={!!ctx?.workbenchMode}
            onSelect={(image) => {
              pick(false);
              intake.takePicked(image);
            }}
            onClose={() => pick(false)}
          />
        </MenuTreeContext.Provider>
      ) : null}
    </div>
  );
}
