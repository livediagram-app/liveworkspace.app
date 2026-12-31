'use client';
// Site Pictures in the Publish panel (docs/specs/040-publishing/publishing.md "Site Pictures"; the owner's design A, "Two
// Rows"): the favicon and the site's social picture, each with what it is now and, for an Editor, Change, which opens
// its window beside the panel (a sheet over it on a phone).
import { useState, type ReactNode } from 'react';
import { Button } from '@livesites/ui';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useSite } from '@/components/site/useSite';
import { PanelHeading } from '../publish-ui';
import { FaviconImage } from './FaviconImage';
import { FaviconWindow } from './FaviconWindow';
import { SocialPictureWindow } from './SocialPictureWindow';
import { SocialThumb } from './SocialThumb';
import { faviconWords, socialPictureWords } from './picture-words';

export function SitePictures({ status }: { status: PublishStatus }) {
  const ctx = useOptionalEditorContext();
  const { site, commit, canEdit } = useSite();
  const [open, setOpen] = useState<'favicon' | 'social' | null>(null);
  // Kept in state, so the window is placed once the section is on the page.
  const [section, setSection] = useState<HTMLElement | null>(null);
  if (!site) return null;
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const change = canEdit && status.can.publish && !!ownerId && !!siteId;
  const toggle = (which: 'favicon' | 'social') => setOpen((v) => (v === which ? null : which));
  const window = change
    ? {
        site,
        commit,
        ownerId,
        siteId,
        uploadOnly: !!ctx?.workbenchMode,
        anchor: section,
        onClose: () => setOpen(null),
      }
    : null;
  return (
    <section
      ref={setSection}
      aria-labelledby="publish-site-pictures"
      data-site-pictures=""
      // As wide as the panel, so the window opens beside the panel rather than over its edge.
      className="flex flex-col gap-2.5 sm:-mx-6 sm:px-6"
    >
      <PanelHeading id="publish-site-pictures">Site Pictures</PanelHeading>
      <div className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
        <Row
          name="Favicon"
          line={faviconWords(site)}
          action={change ? 'Change' : null}
          open={open === 'favicon'}
          onPress={() => toggle('favicon')}
        >
          <span className="block size-10 overflow-hidden rounded-lg ring-1 ring-slate-900/10 dark:ring-white/12">
            <FaviconImage site={site} ownerId={ownerId} />
          </span>
        </Row>
        <Row
          name="Social Picture"
          line={socialPictureWords(site)}
          action={change ? (site.settings.socialImage ? 'Change' : 'Choose') : null}
          open={open === 'social'}
          onPress={() => toggle('social')}
        >
          <SocialThumb ownerId={ownerId} src={site.settings.socialImage} size="row" />
        </Row>
      </div>
      {window && open === 'favicon' ? <FaviconWindow {...window} /> : null}
      {window && open === 'social' ? <SocialPictureWindow {...window} status={status} /> : null}
    </section>
  );
}

function Row({
  name,
  line,
  action,
  open,
  onPress,
  children,
}: {
  name: string;
  line: string;
  /** Its button's word; null for someone who only reads. */
  action: string | null;
  open: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <span className="flex w-[76px] shrink-0 justify-center">{children}</span>
      <div className="min-w-0 flex-1 leading-snug">
        <p className="font-semibold text-slate-900 dark:text-slate-100">{name}</p>
        <p className="line-clamp-2 text-[13px] text-pretty text-slate-600 dark:text-slate-400">
          {line}
        </p>
      </div>
      {action ? (
        <Button
          size="xs"
          variant="secondary"
          aria-label={`${action} ${name}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={onPress}
        >
          {action}
        </Button>
      ) : null}
    </div>
  );
}
