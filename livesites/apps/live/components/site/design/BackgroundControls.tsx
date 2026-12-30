'use client';
// A section's or group's Background in the Design panel (site-editor.md "Right panel", Background; Thomas, 2026-12-29:
// "I want background to be a whole seciton where I can choose colour, picture, video or even the things in
// livedocuments like designs"): Colour, Gradient, Pattern, Design, Picture or Video, then the chosen one's settings
// (a fill's in FillControls.tsx): for a picture (a video's poster) the image's own card and picker, a video's link,
// the Overlay and its Strength, Fit and Position. The picture, the poster and the video are Desktop's base (`base`), the same at every size; the rest is
// set at the breakpoint shown (`editor`).
import type { BgFocus, BgMedia, NodeProps } from '@livesites/design/site';
import { BG_FOCI, groundOf, isFill, overlayStrength } from '@livesites/design/site';
import { FillControls, startFill, type FillKind } from './FillControls';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { ColourField, Field, PictureChoice } from './fields';
import { FitGlyph } from './glyphs';
import { ImageField } from './ImageField';
import { LiveText } from './LiveText';
import { OpacityField } from './OpacityField';
import { StepSlider, stepReadout } from './StepSlider';

type Show = BgMedia | FillKind;

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A frame: empty for None, a hill and sun for Picture, a play mark for Video. */
function ShowGlyph({ show }: { show: Show }) {
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" {...STROKE} />
      {show === 'picture' ? (
        <>
          <path d="M2.5 12.25 6.5 8l3 3 1.75-1.75 2.5 2.5" {...STROKE} />
          <circle cx="10.75" cy="5.75" r="1" fill="currentColor" />
        </>
      ) : show === 'video' ? (
        <path d="M6.75 5.75v4.5L10.5 8Z" fill="currentColor" stroke="none" />
      ) : show === 'gradient' ? (
        <path d="M5 13.25 11 2.75M8.5 13.25l4.25-7.5M1.75 9.5 5.5 2.75" {...STROKE} opacity={0.6} />
      ) : show === 'pattern' ? (
        <>
          {[5, 8, 11].flatMap((x) =>
            [6, 10].map((y) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r={0.9} fill="currentColor" />
            )),
          )}
        </>
      ) : show === 'design' ? (
        <path d="M2.5 10.5c2.5-3 4.5 1 7-2s3-3 4-2.5" {...STROKE} />
      ) : (
        <rect x="4" y="5.25" width="8" height="5.5" rx="1" fill="currentColor" stroke="none" />
      )}
    </svg>
  );
}

/** Nine places in a frame, the one kept in view filled. */
function FocusGlyph({ focus }: { focus: BgFocus }) {
  const at = BG_FOCI.indexOf(focus);
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
      {BG_FOCI.map((f, i) => (
        <circle
          key={f}
          cx={4 + (i % 3) * 4}
          cy={4 + Math.floor(i / 3) * 4}
          r={i === at ? 2 : 1}
          fill="currentColor"
          opacity={i === at ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}

const SHOWS: { value: Show; label: string }[] = [
  { value: 'colour', label: 'Colour' },
  { value: 'gradient', label: 'Gradient' },
  { value: 'pattern', label: 'Pattern' },
  { value: 'design', label: 'Design' },
  { value: 'picture', label: 'Picture' },
  { value: 'video', label: 'Video' },
];

const FITS = [
  { value: 'cover', label: 'Fill' },
  { value: 'contain', label: 'Fit' },
] as const;

const FOCUS_LABEL: Record<BgFocus, string> = {
  'top-left': 'Top Left',
  top: 'Top',
  'top-right': 'Top Right',
  left: 'Left',
  center: 'Centre',
  right: 'Right',
  'bottom-left': 'Bottom Left',
  bottom: 'Bottom',
  'bottom-right': 'Bottom Right',
};

/** The overlay's strengths, None first; a stored strength between them reads as the nearest. */
export const STRENGTHS = [0, 20, 35, 50, 65, 80] as const;
const STRENGTH_STEPS = STRENGTHS.map((v) =>
  v === 0 ? { value: v, label: 'None' } : { value: v, label: `${v}%` },
);
export const nearestStrength = (v: number): number =>
  STRENGTHS.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best), STRENGTHS[0]);

/** What a first Picture or Video starts with, so the words read at once: a Text overlay at 65%. */
export const FIRST_OVERLAY: NodeProps = { bgOverlay: { token: 'text' }, bgOverlayOpacity: 65 };

/** The base editor seen as an image's, so the image's own picture card and picker set the background's picture. A
 *  new picture drops the description the old one kept (`alt` on the box: section-backdrop.ts). */
export function asBackgroundPicture(base: PropEditor): PropEditor {
  const toBg = (patch: NodeProps): NodeProps => {
    const out: NodeProps = {};
    if ('src' in patch) {
      out.bgSrc = patch.src;
      out.alt = undefined;
    }
    if ('originalSrc' in patch) out.bgOriginalSrc = patch.originalSrc;
    if ('art' in patch) out.bgArt = patch.art;
    return out;
  };
  const p = base.props;
  return {
    ...base,
    props: {
      ...p,
      src: p.bgSrc,
      originalSrc: p.bgOriginalSrc,
      art: p.bgArt ?? 'peaks',
      fit: p.bgFit,
    },
    set: (patch) => base.set(toBg(patch)),
    live: {
      ...base.live,
      set: (field, patch, b) => base.live.set(field === 'src' ? 'bgSrc' : field, toBg(patch), b),
      end: (field, unchanged) => base.live.end(field === 'src' ? 'bgSrc' : field, unchanged),
      cancel: (field) => base.live.cancel(field === 'src' ? 'bgSrc' : field),
    },
  };
}

export function BackgroundControls({ editor, base }: { editor: PropEditor; base: PropEditor }) {
  const b = base.props;
  const p = editor.props;
  const bg = p.background;
  const show: Show = b.bgMedia ?? (isFill(bg) ? bg.kind : 'colour');
  const strength = nearestStrength(overlayStrength(p));
  const fit = p.bgFit ?? 'cover';
  const focus = p.bgFocus ?? 'center';
  const choose = (next: Show) => {
    if (next !== 'picture' && next !== 'video') {
      // A fill: no picture or video over it (kept for later), and the fill started from the colour there was.
      if (b.bgMedia) base.set({ bgMedia: undefined });
      const was = isFill(bg) ? bg.kind : 'colour';
      if (was !== next) editor.set({ background: startFill(next, groundOf(bg)) });
      return;
    }
    const first = b.bgOverlay === undefined && b.bgOverlayOpacity === undefined;
    base.set({ bgMedia: next, ...(first ? FIRST_OVERLAY : {}) });
  };
  return (
    <PanelSection title="Background">
      <Field label="Show" k="bgMedia" inside>
        <PictureChoice
          inside="Show"
          label="Background"
          value={show}
          options={SHOWS.map((s) => ({
            ...s,
            caption: true,
            picture: <ShowGlyph show={s.value} />,
          }))}
          columns={3}
          tall
          onChange={choose}
        />
      </Field>
      {show !== 'picture' && show !== 'video' ? (
        <FillControls editor={editor} kind={show} />
      ) : (
        <>
          {show === 'video' ? (
            <Field label="Video Link" k="bgVideo" labelFor={`bgvideo-${base.node.id}`} inside>
              <LiveText
                inside
                key={`${base.node.id}:bgVideo`}
                id={`bgvideo-${base.node.id}`}
                label="Video Link"
                field="bgVideo"
                base
                type="url"
                inputMode="url"
                value={b.bgVideo ?? ''}
                placeholder="https://example.com/loop.mp4"
                editor={base}
                toValue={(v) => ({ bgVideo: v.trim() || undefined })}
              />
              <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                An MP4 or WebM file. Plays muted and on a loop. Phones and anyone who asks for less
                motion see the poster. Publishing keeps a copy, up to 25 MB.
              </p>
            </Field>
          ) : null}
          {/* For a video the link is the video's and comes first; the poster below takes no link of its own, so
              there is one address field (Thomas, 2026-12-29: "I see two url fields?"). */}
          <Field label={show === 'video' ? 'Poster' : 'Picture'} k={['bgSrc', 'bgArt']}>
            <ImageField editor={asBackgroundPicture(base)} noLink={show === 'video'} background />
          </Field>
          <Field label="Overlay" k="bgOverlay" editor={editor} inside>
            <ColourField
              inside="Overlay"
              label="Overlay"
              value={p.bgOverlay}
              editor={editor}
              autoLabel="None"
              onChange={(v) => editor.set({ bgOverlay: v })}
            />
          </Field>
          {p.bgOverlay ? (
            <Field
              label="Strength"
              k="bgOverlayOpacity"
              editor={editor}
              readout={stepReadout(STRENGTH_STEPS, strength)}
            >
              <StepSlider
                label="Overlay Strength"
                value={strength}
                steps={STRENGTH_STEPS}
                onChange={(v) => editor.set({ bgOverlayOpacity: v })}
              />
            </Field>
          ) : null}
          <OpacityField editor={editor} k="bgOpacity" label="Picture Opacity" />
          <Field label="Fit" k="bgFit" editor={editor} inside>
            <PictureChoice
              inside="Fit"
              label="Background Fit"
              value={fit}
              tall
              options={FITS.map((f) => ({
                ...f,
                caption: true,
                picture: <FitGlyph fit={f.value} />,
              }))}
              onChange={(v) => editor.set({ bgFit: v })}
            />
          </Field>
          <Field label="Position" k="bgFocus" editor={editor} inside>
            <PictureChoice
              inside="Position"
              label="Background Position"
              value={focus}
              columns={3}
              tall
              options={BG_FOCI.map((f) => ({
                value: f,
                label: FOCUS_LABEL[f],
                caption: true,
                picture: <FocusGlyph focus={f} />,
              }))}
              onChange={(v) => editor.set({ bgFocus: v })}
            />
          </Field>
        </>
      )}
    </PanelSection>
  );
}
