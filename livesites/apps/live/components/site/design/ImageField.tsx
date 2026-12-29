'use client';
// An image's picture (site-editor.md "Right panel", Image): a thumbnail card with Replace and Remove, its picture or,
// with none, its built-in one (labelled Built In with its name). Replace, or a press on the thumbnail, opens the
// editor's image picker, the one every product's editor uses: Upload, Gallery, Search and Built In. A picture from
// the picker is kept as its picture address (site-pictures.ts); an Offline site keeps the picture itself, made small
// enough (fit-site-picture.ts). Remove goes back to the built-in picture. Use a Link, closed at first, takes a web
// address instead. As a header's Logo (`logo`), it has no built-in picture: with none it offers Choose a Logo, the
// picker has no Built In, and Remove leaves the name alone (site-editor.md "Right panel", Logo).
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button, builtMarkup, htmlProps } from '@livesites/ui';
import {
  artSvg,
  BUILT_IN_IMAGES,
  builtInImage,
  themeVariables,
  type ArtKind,
  type Site,
} from '@livesites/design/site';
import type { PickedImage } from '@/lib/upload-image';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import type { PropEditor } from '../SiteDesignPanel';
import { fitSitePicture } from '../pictures/fit-site-picture';
import { parseSitePicture, sitePictureAddress, useShownPicture } from '../pictures/site-pictures';
import { MoreOptions } from './fields';
import { LiveText } from './LiveText';

const ImagePicker = dynamic(
  () => import('@/components/panels/ImagePicker').then((m) => m.ImagePicker),
  { ssr: false },
);

/** A built-in picture drawn in the site's colours, filling its box. */
export function BuiltInPreview({ site, id, seed }: { site: Site; id: ArtKind; seed: string }) {
  return (
    <span
      aria-hidden
      className="block size-full [&>svg]:block [&>svg]:size-full"
      style={themeVariables(site.theme)}
      {...htmlProps(builtMarkup(artSvg(id, seed)))}
    />
  );
}

/** What a picture is, in words for its card. */
function pictureKind(src: string): string {
  if (parseSitePicture(src)) return 'Your Picture';
  if (src.startsWith('data:')) return 'Your Picture';
  return 'From a Link';
}

export function ImageField({
  editor,
  logo = false,
  noLink = false,
}: {
  editor: PropEditor;
  logo?: boolean;
  /** Leaves out Use a Link (a video's poster: the video's own link is the one link field). */
  noLink?: boolean;
}) {
  const { node, props: p, set, site } = editor;
  const ctx = useOptionalEditorContext();
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const shown = useShownPicture(ownerId, p.src);
  const art = builtInImage(p.art);
  const linked = !!p.src && !parseSitePicture(p.src) && !p.src.startsWith('data:');

  const takePicked = async (image: PickedImage) => {
    setPicking(false);
    setProblem(null);
    if (image.id.startsWith('data:')) {
      const fitted = await fitSitePicture(image.id);
      if (!fitted) {
        setProblem('That picture is too large to keep in an Offline site. Try a smaller one.');
        return;
      }
      set({ src: fitted });
    } else if (siteId) {
      set({ src: sitePictureAddress(image.id, siteId) });
    }
  };

  return (
    <div data-image-field>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPicking(true)}
          aria-label={
            logo
              ? p.src
                ? 'Replace Logo'
                : 'Choose a Logo'
              : p.src
                ? 'Replace Picture'
                : 'Choose a Picture'
          }
          className="group relative h-[72px] w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-slate-100 outline-none ring-1 ring-slate-900/10 transition-shadow duration-micro hover:ring-2 hover:ring-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:bg-slate-800 dark:ring-white/10"
        >
          {p.src ? (
            shown ? (
              <img
                src={shown}
                alt=""
                className={`size-full ${logo || p.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
              />
            ) : (
              <span className="block size-full animate-pulse bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
            )
          ) : logo ? (
            <span className="grid size-full place-items-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
              No Logo
            </span>
          ) : (
            <BuiltInPreview site={site} id={art.id} seed={node.id} />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {p.src ? pictureKind(p.src) : logo ? 'Logo' : 'Built In'}
          </p>
          <p className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
            {p.src
              ? linked
                ? p.src.replace(/^https?:\/\//, '')
                : 'Uploaded Picture'
              : logo
                ? 'Beside the Site Name'
                : art.label}
          </p>
          <div className="mt-1.5 flex gap-1.5">
            <Button variant="secondary" size="xs" onClick={() => setPicking(true)}>
              {logo && !p.src ? 'Choose' : 'Replace'}
            </Button>
            {p.src ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setProblem(null);
                  set({ src: undefined });
                }}
              >
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {problem ? (
        <p role="alert" className="mt-2 text-xs text-amber-700 dark:text-amber-300">
          {problem}
        </p>
      ) : null}
      {noLink ? null : (
        <MoreOptions label="Use a Link">
          <LiveText
            key={`${node.id}:${editor.bp}`}
            label="Picture Link"
            field="src"
            type="url"
            inputMode="url"
            value={linked ? (p.src ?? '') : ''}
            placeholder="https://example.com/picture.jpg"
            editor={editor}
            toValue={(v) => ({ src: v.trim() || undefined })}
          />
          <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            A picture on another site. Publishing keeps a copy, so it stays if that site changes.
          </p>
        </MoreOptions>
      )}
      {picking && ownerId && siteId ? (
        <ImagePicker
          ownerId={ownerId}
          siteId={siteId}
          uploadOnly={!!ctx?.workbenchMode}
          forElementId={null}
          builtIn={
            logo
              ? undefined
              : {
                  current: p.src ? null : art.id,
                  items: BUILT_IN_IMAGES.map((b) => ({
                    id: b.id,
                    label: b.label,
                    preview: <BuiltInPreview site={site} id={b.id} seed={node.id} />,
                  })),
                  onPick: (id) => {
                    setPicking(false);
                    setProblem(null);
                    set({ src: undefined, art: id as ArtKind });
                  },
                }
          }
          onSelect={(image) => void takePicked(image)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </div>
  );
}
