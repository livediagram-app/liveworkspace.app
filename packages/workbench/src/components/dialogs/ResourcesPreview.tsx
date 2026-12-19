'use client';

// The picture over the Resources dialog's list (each product's docs/specs/008-canvas/element-menu-quick-bar.md
// "Resources"): the element itself, as its canvas draws it, on its canvas's colour, wearing a badge for each resource
// it has, as it does on the canvas, with a caption saying how many. The editor hands the picture in (its own renderer
// drew it, lib/element-picture); until it has one, or where it could not draw one, a stand-in card with the
// element's name holds the place.
import { useMemo } from 'react';
import { htmlProps } from '@liveworkspace/trusted-types';
import { sanitizedHtml } from '@liveworkspace/trusted-types/sanitize';
import type { ElementPicture } from '../../lib/element-picture';
import type { ResourceOption } from '../palette/element-resources';

const STAGE =
  'relative grid h-32 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-[radial-gradient(rgb(148_163_184/0.45)_1px,transparent_1.3px)] bg-size-[14px_14px] sm:h-36 dark:border-slate-700 dark:bg-[radial-gradient(rgb(100_116_139/0.45)_1px,transparent_1.3px)]';
// The stand-in's stage: the dialog's own canvas grey, as no canvas colour is known.
const STAND_IN_STAGE = 'bg-slate-100 dark:bg-slate-800/70';
const BADGE =
  'flex size-[22px] items-center justify-center rounded-[7px] bg-brand-700 text-white dark:bg-brand-600 [&_svg]:size-3';

export function ResourcesPreview({
  elementName,
  options,
  picture,
}: {
  elementName: string;
  options: readonly ResourceOption[];
  /** The element as its canvas draws it; null or absent shows the stand-in card. */
  picture?: ElementPicture | null;
}) {
  const on = options.filter((o) => o.on);
  // Sanitised once per drawing, not on every render of the dialog around it (a screen change, a badge).
  const markup = picture?.markup;
  const safe = useMemo(
    () => (markup === undefined ? null : htmlProps(sanitizedHtml(markup, 'svg-content'))),
    [markup],
  );
  // The badges sit on the picture's top right corner, ringed in the colour behind them so they read as on top.
  const badges = on.length ? (
    <span className="absolute -right-2.5 -top-2.5 flex gap-[3px]">
      {on.map((o) => (
        <span
          key={o.key}
          data-preview-badge={o.key}
          className={
            picture
              ? BADGE
              : `${BADGE} shadow-[0_0_0_2px_white] dark:shadow-[0_0_0_2px_var(--color-slate-900)]`
          }
          style={picture ? { boxShadow: `0 0 0 2px ${picture.paper}` } : undefined}
        >
          {o.icon}
        </span>
      ))}
    </span>
  ) : null;
  return (
    <div
      aria-hidden
      data-resources-preview={picture ? 'element' : 'stand-in'}
      className={`${STAGE} ${picture ? '' : STAND_IN_STAGE}`}
      style={picture ? { backgroundColor: picture.paper } : undefined}
    >
      {picture ? (
        // Up a little from the middle, clear of the caption under it.
        <span className="relative -mt-3 inline-flex motion-safe:animate-fade-in">
          <svg
            data-preview-picture=""
            viewBox={picture.viewBox}
            width={picture.width}
            height={picture.height}
            preserveAspectRatio="xMidYMid meet"
            overflow="visible"
            // The editor's own renderer's markup, sanitised as every drawn preview is (the Layers rows').
            {...safe}
          />
          {badges}
        </span>
      ) : (
        <div className="relative grid h-[4.5rem] w-32 place-items-center rounded-[10px] border-2 border-brand-500 bg-white px-2 text-[13px] font-semibold text-slate-700 shadow-[0_8px_20px_-12px_rgb(15_23_42/0.45)] dark:border-brand-400 dark:bg-slate-900 dark:text-slate-200">
          <span className="truncate">{elementName}</span>
          {badges}
        </div>
      )}
      {/* On a picture the caption wears a plate of its own, so it reads on any canvas colour. */}
      <span
        className={`absolute bottom-2 left-3 text-[11.5px] ${
          picture
            ? 'rounded-md bg-white/90 px-1.5 py-0.5 text-slate-600 dark:bg-slate-900/90 dark:text-slate-300'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {on.length
          ? `${on.length} attached, shown as badges on the canvas`
          : 'Nothing attached yet'}
      </span>
    </div>
  );
}
