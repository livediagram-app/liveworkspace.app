'use client';
// A Background's fill in the Design panel (site-editor.md "Right panel", Background): one Colour, a Gradient between
// two of the theme's colours, a Pattern of one over another, or a Design (Mesh, Aurora) drawn in the theme's colours,
// livedocuments' backgrounds as a website section takes them (@liveworkspace/page-background). Set at the
// breakpoint shown.
import {
  isFill,
  SITE_DESIGNS,
  SITE_PATTERNS,
  type ColourRef,
  type SiteDesign,
  type SiteFill,
  type SitePattern,
} from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { ColourField, Field, PictureChoice, SwitchField } from './fields';
import { StepSlider, stepReadout } from './StepSlider';

export type FillKind = 'colour' | SiteFill['kind'];

/** What a fill starts as, in the theme's colours: a soft surface-to-page gradient, page dots, a mesh. */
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
  return { kind: 'design', design: 'mesh' };
}

const ANGLES = [0, 45, 90, 135, 160, 180, 225, 270, 315] as const;
const ANGLE_STEPS = ANGLES.map((a) => ({ value: a, label: `${a}°` }));
const nearestAngle = (a: number) =>
  ANGLES.reduce((best, s) => (Math.abs(s - a) < Math.abs(best - a) ? s : best), ANGLES[0]);

const PATTERN_LABEL: Record<SitePattern, string> = { dots: 'Dots', grid: 'Grid', lines: 'Lines' };
const DESIGN_LABEL: Record<SiteDesign, string> = { mesh: 'Mesh', aurora: 'Aurora' };

/** A small swatch of a fill, drawn as the site draws it. */
function Sample({ css }: { css: string }) {
  return <span aria-hidden className="block h-5 w-full rounded" style={{ background: css }} />;
}
const PATTERN_CSS: Record<SitePattern, string> = {
  dots: 'radial-gradient(currentColor 1px, transparent 1.3px) 0 0/6px 6px',
  grid: 'linear-gradient(currentColor 1px, transparent 1px) 0 0/7px 7px, linear-gradient(90deg, currentColor 1px, transparent 1px) 0 0/7px 7px',
  lines: 'repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 5px)',
};
const DESIGN_CSS: Record<SiteDesign, string> = {
  mesh: 'radial-gradient(at 15% 20%, rgb(14 165 233 / .45), transparent 55%), radial-gradient(at 85% 80%, rgb(168 85 247 / .35), transparent 55%)',
  aurora:
    'linear-gradient(115deg, transparent 15%, rgb(16 185 129 / .4) 40%, transparent 65%), linear-gradient(160deg, transparent 30%, rgb(56 189 248 / .35) 55%, transparent 80%)',
};

export function FillControls({ editor, kind }: { editor: PropEditor; kind: FillKind }) {
  const bg = editor.props.background;
  const fill = isFill(bg) ? bg : undefined;
  const put = (next: ColourRef | SiteFill | undefined) => editor.set({ background: next });
  if (kind === 'colour')
    return (
      <Field label="Colour" k="background" editor={editor}>
        <ColourField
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
        <Field label="From" k="background" editor={editor}>
          <ColourField
            label="Gradient From"
            value={fill.from}
            editor={editor}
            onChange={(v) => put({ ...fill, from: v ?? { token: 'surface' } })}
          />
        </Field>
        <Field label="To">
          <ColourField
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
        <Field label="Pattern" k="background" editor={editor}>
          <PictureChoice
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
        <Field label="Colour">
          <ColourField
            label="Pattern Ground"
            value={fill.ground}
            editor={editor}
            onChange={(ground) => put({ ...fill, ground })}
          />
        </Field>
        <Field label="Pattern Colour">
          <ColourField
            label="Pattern Ink"
            value={fill.ink}
            editor={editor}
            onChange={(ink) => put({ ...fill, ink })}
          />
        </Field>
      </>
    );
  if (fill?.kind === 'design')
    return (
      <>
        <Field label="Design" k="background" editor={editor}>
          <PictureChoice
            label="Design"
            tall
            value={fill.design}
            options={SITE_DESIGNS.map((d) => ({
              value: d,
              label: DESIGN_LABEL[d],
              caption: true,
              picture: <Sample css={DESIGN_CSS[d]} />,
            }))}
            onChange={(design) => put({ ...fill, design })}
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
  return null;
}
