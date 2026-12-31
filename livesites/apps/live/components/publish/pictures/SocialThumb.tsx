'use client';
// A social picture in the shape shared links show it (docs/specs/040-publishing/publishing.md "Site Pictures"), or a
// dashed box with a picture's glyph when there is none.
import { lucideGlyph } from '@livesites/ui';
import { lucideImage } from '@liveworkspace/icons/lucide';
import { ShownPicture } from './PictureChoices';

const Small = lucideGlyph(lucideImage, 16);
const Large = lucideGlyph(lucideImage, 28);

export function SocialThumb({
  ownerId,
  src,
  size,
  dimmed = false,
}: {
  ownerId: string | null;
  src: string | undefined;
  /** `row` 76 by 40; `card` the whole width at 1.91:1. */
  size: 'row' | 'card';
  /** The site's picture on a page that has none of its own. */
  dimmed?: boolean;
}) {
  const row = size === 'row';
  const box = row ? 'h-10 w-[76px] shrink-0 rounded-md' : 'aspect-[1200/630] w-full';
  if (!src) {
    const Glyph = row ? Small : Large;
    return (
      <span
        data-social-thumb="none"
        className={`flex items-center justify-center text-slate-500 dark:text-slate-400 ${box} ${
          row ? 'border border-dashed border-slate-300 dark:border-slate-600' : ''
        }`}
      >
        {row ? (
          <Glyph aria-hidden />
        ) : (
          <span className="m-3 flex size-[calc(100%-1.5rem)] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 text-[13px] dark:border-slate-600">
            <Glyph aria-hidden />
            Links show words only
          </span>
        )}
      </span>
    );
  }
  return (
    <span
      data-social-thumb=""
      className={`block overflow-hidden bg-slate-100 dark:bg-slate-800 ${box} ${
        row ? 'ring-1 ring-slate-900/10 dark:ring-white/12' : ''
      } ${dimmed ? 'opacity-50' : ''}`}
    >
      <ShownPicture ownerId={ownerId} src={src} />
    </span>
  );
}
