'use client';
// An image's groups in the Design panel (site-editor.md "Right panel", Image): the picture and its Alt Text, then its
// Frame: Fit as pictures named inside their tiles, Shape as pictures, Width as a slider from Column (no fixed width) to 1280px.
// In a section with a choice for all its pictures (PicturesControls.tsx), Show, the part kept and Shape stand in for them.
import type { MediaMode } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice } from './fields';
import { AspectGlyph, FitGlyph } from './glyphs';
import { ImageField } from './ImageField';
import { LiveText } from './LiveText';
import { PictureFrame, type InSection } from './PicturesControls';
import { StepSlider, stepReadout } from './StepSlider';

const FITS = [
  { value: 'cover', label: 'Fill' },
  { value: 'contain', label: 'Fit' },
] as const;

const SHAPES = [
  { value: 'auto', label: 'Original' },
  { value: '1/1', label: 'Square' },
  { value: '4/3', label: '4:3' },
  { value: '4/5', label: 'Tall' },
  { value: '16/9', label: 'Wide' },
  { value: '21/9', label: 'Banner' },
] as const;

/** A picture's fixed widths, Column (0: none, it fills the width it is given) first. */
export const IMAGE_WIDTHS = [0, 160, 240, 320, 400, 480, 640, 800, 960, 1280] as const;
const WIDTH_STEPS = IMAGE_WIDTHS.map((w) =>
  w === 0 ? { value: w, label: 'Column' } : { value: w, label: `${w}`, detail: 'px' },
);

/** The step nearest a stored width (one set by an agent need not be a step). */
export function nearestWidth(px: number | undefined): number {
  if (!px) return 0;
  return IMAGE_WIDTHS.reduce(
    (best, w) => (w !== 0 && Math.abs(w - px) < Math.abs(best - px) ? w : best),
    IMAGE_WIDTHS[1],
  );
}

const VIDEO_SHAPES = [
  { value: '16/9', label: 'Wide' },
  { value: '4/3', label: '4:3' },
  { value: '1/1', label: 'Square' },
  { value: '4/5', label: 'Tall' },
  { value: '9/16', label: 'Upright' },
  { value: '21/9', label: 'Banner' },
] as const;

export function ImageControls({
  editor,
  media,
  base = editor,
  within,
}: {
  editor: PropEditor;
  media?: MediaMode;
  /** The picture at Desktop, for what is the same at every size. */
  base?: PropEditor;
  /** The section's choice for all its pictures, where it has one. */
  within?: InSection | null;
}) {
  const { node, props: p, set } = editor;
  const fit = p.fit ?? 'cover';
  const aspect = p.aspect ?? '4/3';
  const width = nearestWidth(p.imageWidth);
  // A video's or an embed's own settings are the media controls'; its frame is the picture's.
  const waits = media && !(media === 'video' ? editor.node.props.video : editor.node.props.embed);
  return (
    <>
      {media && !waits ? null : (
        <PanelSection title="Image">
          <Field label="Picture" k={['src', 'art']} editor={editor} inside>
            <ImageField editor={editor} />
          </Field>
          <Field label="Alt Text" k="alt" editor={editor} labelFor={`alt-${node.id}`} inside>
            <LiveText
              inside
              key={`${node.id}:${editor.bp}`}
              id={`alt-${node.id}`}
              label="Alt Text"
              field="alt"
              value={p.alt ?? ''}
              placeholder="Describe it for people who can’t see it"
              editor={editor}
              toValue={(v) => ({ alt: v.trim() ? v : undefined })}
            />
          </Field>
        </PanelSection>
      )}
      <PanelSection title="Frame">
        {within ? <PictureFrame base={base} within={within} /> : null}
        {media || within ? null : (
          <Field label="Fit" k="fit" editor={editor} inside>
            <PictureChoice
              inside="Fit"
              label="Fit"
              value={fit}
              tall
              options={FITS.map((f) => ({
                ...f,
                caption: true,
                picture: <FitGlyph fit={f.value} />,
              }))}
              onChange={(v) => set({ fit: v })}
            />
          </Field>
        )}
        {within ? null : (
          <Field label="Shape" k="aspect" editor={editor} inside>
            <PictureChoice
              inside="Shape"
              label="Shape"
              value={aspect}
              options={(media ? VIDEO_SHAPES : SHAPES).map((s) => ({
                ...s,
                picture: <AspectGlyph aspect={s.value} />,
              }))}
              onChange={(v) => set({ aspect: v })}
            />
          </Field>
        )}
        <Field
          label="Width"
          k="imageWidth"
          editor={editor}
          readout={stepReadout(WIDTH_STEPS, width)}
        >
          <StepSlider
            label="Width"
            value={width}
            steps={WIDTH_STEPS}
            onChange={(v) => set({ imageWidth: v === 0 ? undefined : v })}
          />
        </Field>
      </PanelSection>
    </>
  );
}
