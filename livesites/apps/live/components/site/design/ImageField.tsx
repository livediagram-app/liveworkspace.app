'use client';
// An image's picture (site-editor.md "Right panel", Image): a thumbnail card with Replace and Remove, its picture or,
// with none, its built-in one (labelled Built In with its name). Replace, or a press on the thumbnail, opens the
// editor's image picker, the one every product's editor uses: Upload, Gallery, Search and Built In. A picture from
// the picker is kept as its picture address (site-pictures.ts); an Offline site keeps the picture itself, made small
// enough (fit-site-picture.ts). Remove goes back to the built-in picture. Use a Link, closed at first, takes a web
// address instead. As a header's Logo (`logo`), it has no built-in picture: with none it offers Choose a Logo, the
// picker has no Built In, and Remove leaves the name alone (site-editor.md "Right panel", Logo). As a Logos item's
// logo (`marks`), its Built In is the logo marks, each drawn with the logo's name, and Remove leaves the name as words
// (site-editor.md "Right panel", Logo in a Logos section). Under the card, a picture of the person's own, an Offline
// site's or a link's offers Remove Background, then Restore Background (./RemoveBackgroundRow.tsx).
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { Button, builtMarkup, htmlProps } from '@livesites/ui';
import {
  artSvg,
  BUILT_IN_IMAGES,
  builtInImage,
  LOGO_MARKS,
  logoMark,
  logoMarkSvg,
  themeVariables,
  type ArtKind,
  type LogoMarkId,
  type Site,
} from '@livesites/design/site';
import type { PickedImage } from '@/lib/upload-image';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import type { PropEditor } from '../SiteDesignPanel';
import { fitSitePicture } from '../pictures/fit-site-picture';
import { parseSitePicture, sitePictureAddress, useShownPicture } from '../pictures/site-pictures';
import {
  cutoutKey,
  cutsOut,
  removeSiteBackground,
  restorePicture,
  type PictureAt,
} from '../pictures/site-cutout';
import { useSite } from '../useSite';
import { useSiteEditor } from '../site-editor-store';
import { RemoveBackgroundRow } from './RemoveBackgroundRow';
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

// A mark's lettering, as the site draws it (render-logo.ts `.ls-lw-*`), at panel size.
const LETTERING: Record<1 | 2 | 3 | 4, string> = {
  1: 'font-bold tracking-tight',
  2: 'text-[0.78em] font-bold uppercase tracking-[0.14em]',
  3: 'font-medium italic [font-family:Georgia,serif]',
  4: 'font-extrabold lowercase tracking-tighter',
};

/** A built-in logo mark drawn in the site's colours with the logo's name beside it, centred in its box. */
/** The size a logo mark and its name are drawn at in the 88 px thumbnail: 11 px, smaller for a longer name so the
 *  whole name shows (a mark is 1.9em, its gap 0.35em, a letter about 0.62em, in the 72 px inside the padding), and
 *  never under 7 px, past which the name is cut. */
export function thumbMarkPx(name: string): number {
  const room = 72 / (2.25 + 0.62 * [...name].length);
  return Math.max(7, Math.min(11, Math.floor(room * 2) / 2));
}

export function LogoMarkPreview({
  site,
  id,
  name,
  size = 13,
}: {
  site: Site;
  id: LogoMarkId;
  name: string;
  size?: number;
}) {
  const mark = logoMark(id);
  return (
    <span
      aria-hidden
      className="flex size-full items-center justify-center gap-[0.35em] overflow-hidden px-2"
      style={{
        ...themeVariables(site.theme),
        background: 'var(--ls-background)',
        color: 'var(--ls-text)',
        fontSize: size,
      }}
    >
      <span
        className="block size-[1.9em] shrink-0 [&>svg]:block [&>svg]:size-full"
        {...htmlProps(builtMarkup(logoMarkSvg(id)))}
      />
      {name ? (
        <span
          className={`min-w-0 truncate leading-none ${LETTERING[mark?.lettering ?? 1]}`}
          style={mark?.lettering === 3 ? undefined : { fontFamily: 'var(--ls-heading-font)' }}
        >
          {name}
        </span>
      ) : null}
    </span>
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
  marks,
  noLink = false,
  background = false,
}: {
  editor: PropEditor;
  /** The picture behind a section or group (`bgSrc`), not the node's own: where Remove Background keeps its own. */
  background?: boolean;
  logo?: boolean;
  /** A Logos item's logo: its Built In is the logo marks, drawn with `name`, the logo's name. */
  marks?: { name: string };
  /** Leaves out Use a Link (a video's poster: the video's own link is the one link field). */
  noLink?: boolean;
}) {
  const { node, props: p, set, site } = editor;
  const ctx = useOptionalEditorContext();
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const { site: liveSite, commit, canEdit } = useSite();
  const latestSite = useLatest(liveSite);
  const sectionId = useSiteEditor((s) => s.selection?.sectionId ?? null);
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const shown = useShownPicture(ownerId, p.src);
  const art = builtInImage(p.art);
  const linked = !!p.src && !parseSitePicture(p.src) && !p.src.startsWith('data:');
  const mark = marks ? logoMark(p.mark) : null;
  // A logo with neither a picture nor a mark shows its name as words.
  const words = !!marks && !p.src && !mark;

  // Remove Background (site-editor.md "Right panel", Remove Background): the picture's place, at this breakpoint.
  const at: PictureAt | null = sectionId
    ? { sectionId, nodeId: node.id, slot: background ? 'background' : 'picture', bp: editor.bp }
    : null;
  const cuttable = canEdit && !!at && !!ownerId && !!siteId && cutsOut(p.src);
  const removeBackground = () => {
    if (!at || !ownerId || !siteId || !p.src) return;
    setProblem(null);
    void removeSiteBackground({
      at,
      src: p.src,
      alt: p.alt || marks?.name || (logo ? p.text || 'Logo' : undefined),
      ownerId,
      siteId,
      site: () => latestSite.current,
      commit,
    });
  };
  const restoreBackground = () => {
    if (at) commit((s) => restorePicture(s, at));
  };

  const takePicked = async (image: PickedImage) => {
    setPicking(false);
    setProblem(null);
    if (image.id.startsWith('data:')) {
      const fitted = await fitSitePicture(image.id);
      if (!fitted) {
        setProblem('That picture is too large to keep in an Offline site. Try a smaller one.');
        return;
      }
      set({ src: fitted, originalSrc: undefined });
    } else if (siteId) {
      set({ src: sitePictureAddress(image.id, siteId), originalSrc: undefined });
    }
  };

  return (
    <div data-image-field>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPicking(true)}
          aria-label={
            logo || marks
              ? p.src
                ? 'Replace Logo'
                : 'Choose a Logo'
              : p.src
                ? 'Replace Picture'
                : 'Choose a Picture'
          }
          className="group relative h-[66px] w-[88px] shrink-0 cursor-pointer overflow-hidden rounded-lg bg-slate-100 outline-none ring-1 ring-slate-900/10 transition-shadow duration-micro hover:ring-2 hover:ring-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:bg-slate-800 dark:ring-white/10"
        >
          {p.src ? (
            shown ? (
              <img
                src={shown}
                alt=""
                className={`size-full ${logo || marks || p.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
              />
            ) : (
              <span className="block size-full animate-pulse bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
            )
          ) : mark ? (
            <LogoMarkPreview
              site={site}
              id={mark.id}
              name={marks?.name ?? ''}
              size={thumbMarkPx(marks?.name ?? '')}
            />
          ) : words ? (
            <span
              className="grid size-full place-items-center overflow-hidden px-2 text-center text-[12px] font-semibold leading-tight"
              style={{
                ...themeVariables(site.theme),
                background: 'var(--ls-background)',
                color: 'var(--ls-muted)',
                fontFamily: 'var(--ls-heading-font)',
              }}
            >
              <span className="line-clamp-2">{marks?.name || 'No Name'}</span>
            </span>
          ) : logo ? (
            <span className="grid size-full place-items-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
              No Logo
            </span>
          ) : (
            <BuiltInPreview site={site} id={art.id} seed={node.id} />
          )}
        </button>
        {/* No width of its own (w-0), so a long link is cut short here, never widening the panel. */}
        <div className="w-0 min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {p.src ? pictureKind(p.src) : logo || words ? 'Logo' : 'Built In'}
          </p>
          <p className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
            {p.src
              ? p.originalSrc
                ? 'Background Removed'
                : linked
                  ? p.src.replace(/^https?:\/\//, '')
                  : 'Uploaded Picture'
              : mark
                ? mark.label
                : words
                  ? 'Shown as Words'
                  : logo
                    ? 'Beside the Site Name'
                    : art.label}
          </p>
          <div className="mt-1.5 flex gap-1.5">
            <Button variant="secondary" size="xs" onClick={() => setPicking(true)}>
              {(logo && !p.src) || words ? 'Choose' : 'Replace'}
            </Button>
            {p.src || mark ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setProblem(null);
                  // A logo's Remove leaves its name as words; any other picture goes back to its built-in one.
                  set(
                    marks
                      ? { src: undefined, originalSrc: undefined, mark: undefined }
                      : { src: undefined, originalSrc: undefined },
                  );
                }}
              >
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {cuttable && at ? (
        <RemoveBackgroundRow
          runKey={cutoutKey(at)}
          src={p.src}
          cutOut={!!p.originalSrc}
          onRemove={removeBackground}
          onRestore={restoreBackground}
        />
      ) : null}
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
            toValue={(v) => ({ src: v.trim() || undefined, originalSrc: undefined })}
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
            marks
              ? {
                  current: p.src ? null : (mark?.id ?? null),
                  items: LOGO_MARKS.map((m) => ({
                    id: m.id,
                    label: m.label,
                    preview: <LogoMarkPreview site={site} id={m.id} name={marks.name || m.label} />,
                  })),
                  onPick: (id) => {
                    setPicking(false);
                    setProblem(null);
                    set({ src: undefined, originalSrc: undefined, mark: id as LogoMarkId });
                  },
                }
              : logo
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
                      set({ src: undefined, originalSrc: undefined, art: id as ArtKind });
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
