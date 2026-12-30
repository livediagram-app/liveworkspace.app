'use client';
// A Background's fill in the Design panel (site-editor.md "Right panel", Background): one Colour, a Gradient between
// two of the theme's colours, a Pattern of one over another, or a Design (livedocuments' page designs that suit a
// section, @liveworkspace/page-designs) drawn in the theme's colours: its gallery, its Style, Strength and Moves
// Slowly. livedocuments' backgrounds as a website section takes them. Set at the breakpoint shown.
import {
  designIntensity,
  isFill,
  SITE_DESIGN_META,
  siteDesignAnimates,
  SITE_PATTERNS,
  type ColourRef,
  type SiteDesignFill,
  type SiteFill,
  type SitePattern,
} from '@livesites/design/site';
import { DesignPicker, previewUrl, usePreviewPalette } from './DesignPicker';
import type { PropEditor } from '../SiteDesignPanel';
import { ColourField, Field, PictureChoice, SwitchField } from './fields';
import { StepSlider, stepReadout } from './StepSlider';

export type FillKind = 'colour' | SiteFill['kind'];

/** What a fill starts as, in the theme's colours: a soft surface-to-page gradient, page dots, a soft mesh. */
export function startFill(
  kind: FillKind,
  colour: ColourRef | undefined,
): ColourRef | SiteFill | undefined {
  if (kind === 'colour') return colour;
  if (kind === 'gradient')
    return {
      kind: 'gradient',
      from: colour ?? { token: 'surface' },
      to: { token: 'background' },
      angle: 160,
    };
  if (kind === 'pattern')
    return { kind: 'pattern', pattern: 'dots', ...(colour ? { ground: colour } : {}) };
  return { kind: 'design', design: 'soft-mesh' };
}

const ANGLES = [0, 45, 90, 135, 160, 180, 225, 270, 315] as const;
const ANGLE_STEPS = ANGLES.map((a) => ({ value: a, label: `${a}°` }));
const nearestAngle = (a: number) =>
  ANGLES.reduce((best, s) => (Math.abs(s - a) < Math.abs(best - a) ? s : best), ANGLES[0]);

const PATTERN_LABEL: Record<SitePattern, string> = { dots: 'Dots', grid: 'Grid', lines: 'Lines' };

/** A design's strengths; a stored strength between them, or the design's own default, reads as the nearest. */
const INTENSITIES = [0.3, 0.5, 0.7, 0.85, 1] as const;
const INTENSITY_STEPS = INTENSITIES.map((v, i) => ({
  value: v,
  label: ['Faint', 'Soft', 'Medium', 'Strong', 'Full'][i]!,
  detail: `${Math.round(v * 100)}%`,
}));
const nearestIntensity = (v: number) =>
  INTENSITIES.reduce(
    (best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best),
    INTENSITIES[0],
  );

/** A small swatch of a fill, drawn as the site draws it. */
function Sample({ css }: { css: string }) {
  return <span aria-hidden className="block h-5 w-full rounded" style={{ background: css }} />;
}
const PATTERN_CSS: Record<SitePattern, string> = {
  dots: 'radial-gradient(currentColor 1px, transparent 1.3px) 0 0/6px 6px',
  grid: 'linear-gradient(currentColor 1px, transparent 1px) 0 0/7px 7px, linear-gradient(90deg, currentColor 1px, transparent 1px) 0 0/7px 7px',
  lines: 'repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 5px)',
};
export function FillControls({ editor, kind }: { editor: PropEditor; kind: FillKind }) {
  const bg = editor.props.background;
  const fill = isFill(bg) ? bg : undefined;
  const put = (next: ColourRef | SiteFill | undefined) => editor.set({ background: next });
  if (kind === 'colour')
    return (
      <Field label="Colour" k="background" editor={editor} inside>
        <ColourField
          inside="Colour"
          label="Background Colour"
          value={isFill(bg) ? undefined : bg}
          editor={editor}
          onChange={put}
        />
      </Field>
    );
  if (fill?.kind === 'gradient')
    return (
      <>
        <Field label="From" k="background" editor={editor} inside>
          <ColourField
            inside="From"
            label="Gradient From"
            value={fill.from}
            editor={editor}
            onChange={(v) => put({ ...fill, from: v ?? { token: 'surface' } })}
          />
        </Field>
        <Field label="To" inside>
          <ColourField
            inside="To"
            label="Gradient To"
            value={fill.to}
            editor={editor}
            onChange={(v) => put({ ...fill, to: v ?? { token: 'background' } })}
          />
        </Field>
        <Field label="Angle" readout={stepReadout(ANGLE_STEPS, nearestAngle(fill.angle ?? 160))}>
          <StepSlider
            label="Gradient Angle"
            value={nearestAngle(fill.angle ?? 160)}
            steps={ANGLE_STEPS}
            onChange={(angle) => put({ ...fill, angle })}
          />
        </Field>
        <SwitchField
          label="Moves Slowly"
          hint="A slow drift of the light. Still for anyone who asks for less motion."
          checked={!!fill.moving}
          onChange={(moving) => put({ ...fill, moving: moving || undefined })}
        />
      </>
    );
  if (fill?.kind === 'pattern')
    return (
      <>
        <Field label="Pattern" k="background" editor={editor} inside>
          <PictureChoice
            inside="Pattern"
            label="Pattern"
            tall
            value={fill.pattern}
            options={SITE_PATTERNS.map((p) => ({
              value: p,
              label: PATTERN_LABEL[p],
              caption: true,
              picture: <Sample css={PATTERN_CSS[p]} />,
            }))}
            onChange={(pattern) => put({ ...fill, pattern })}
          />
        </Field>
        <Field label="Colour" inside>
          <ColourField
            inside="Colour"
            label="Pattern Ground"
            value={fill.ground}
            editor={editor}
            onChange={(ground) => put({ ...fill, ground })}
          />
        </Field>
        <Field label="Pattern Colour" inside>
          <ColourField
            inside="Pattern"
            label="Pattern Ink"
            value={fill.ink}
            editor={editor}
            onChange={(ink) => put({ ...fill, ink })}
          />
        </Field>
      </>
    );
  if (fill?.kind === 'design') return <DesignControls editor={editor} fill={fill} put={put} />;
  return null;
}

/** A Design's settings: the gallery's tile, its Style (each drawn small), its Strength and, for one that moves,
 *  Moves Slowly. */
function DesignControls({
  editor,
  fill,
  put,
}: {
  editor: PropEditor;
  fill: SiteDesignFill;
  put: (next: SiteFill) => void;
}) {
  const theme = editor.site.theme;
  const { palette, paper } = usePreviewPalette(theme);
  const meta = SITE_DESIGN_META.find((d) => d.id === fill.design);
  const intensity = nearestIntensity(designIntensity(fill));
  const styles = meta?.variants ?? [];
  return (
    <>
      <Field label="Design" k="background" editor={editor}>
        <DesignPicker
          theme={theme}
          value={fill}
          // A new design starts at its own defaults; only Moves Slowly carries over where it can move.
          onChange={(design) =>
            put({
              kind: 'design',
              design,
              ...(fill.moving && siteDesignAnimates(design) ? { moving: true } : {}),
            })
          }
        />
      </Field>
      {styles.length > 1 ? (
        <Field label="Style" inside>
          <PictureChoice
            inside="Style"
            label="Design Style"
            tall
            columns={Math.min(3, styles.length)}
            value={fill.variant ?? styles[0]!.id}
            options={styles.map((s) => ({
              value: s.id,
              label: s.label,
              caption: true,
              picture: (
                <span
                  aria-hidden
                  className="relative block aspect-[16/9] w-[calc(100%-12px)] overflow-hidden rounded ring-1 ring-slate-900/10 dark:ring-white/10"
                  style={{ background: paper }}
                >
                  <img
                    alt=""
                    src={previewUrl({ ...fill, variant: s.id }, palette, {
                      width: 320,
                      height: 180,
                    })}
                    className="absolute inset-0 size-full object-cover"
                  />
                </span>
              ),
            }))}
            onChange={(variant) =>
              put({ ...fill, variant: variant === styles[0]!.id ? undefined : variant })
            }
          />
        </Field>
      ) : null}
      <Field label="Strength" readout={stepReadout(INTENSITY_STEPS, intensity)}>
        <StepSlider
          label="Design Strength"
          value={intensity}
          steps={INTENSITY_STEPS}
          onChange={(v) => put({ ...fill, intensity: v })}
        />
      </Field>
      {siteDesignAnimates(fill.design) ? (
        <SwitchField
          label="Moves Slowly"
          hint="Its light drifts on the published page. Still for anyone who asks for less motion."
          checked={!!fill.moving}
          onChange={(moving) => put({ ...fill, moving: moving || undefined })}
        />
      ) : null}
    </>
  );
}
