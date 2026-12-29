'use client';
// A Logos section's look in the Design panel (site-editor.md "Right panel", Logos; section-library.md "A logo may be a
// picture"): its Colours, two tiles each drawn as a small row of logos, and its Logo Height as a slider. Both are the
// section's, the same at every size, so the panel hands it the section at Desktop.
import { DEFAULT_LOGO_HEIGHT, type LogoMarkId } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice } from './fields';
import { LogoMarkPreview } from './ImageField';
import { StepSlider, stepReadout } from './StepSlider';

/** The heights a logo may be drawn at, in px. */
export const LOGO_HEIGHTS = [20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96] as const;
const HEIGHT_STEPS = LOGO_HEIGHTS.map((h) => ({ value: h, label: `${h}`, detail: 'px' }));

/** The step nearest a stored height (one set by an agent need not be a step). */
export function nearestLogoHeight(px: number | undefined): number {
  const want = px ?? DEFAULT_LOGO_HEIGHT;
  return LOGO_HEIGHTS.reduce((best, h) => (Math.abs(h - want) < Math.abs(best - want) ? h : best));
}

const SAMPLE: LogoMarkId[] = ['orbit', 'summit', 'bloom'];

/** Three marks in a row, as the section draws them in that colour. */
function ToneSample({ editor, mono }: { editor: PropEditor; mono: boolean }) {
  return (
    <span
      aria-hidden
      className="flex h-7 w-full items-center justify-center gap-1 overflow-hidden rounded-md"
      style={mono ? { filter: 'grayscale(1)', opacity: 0.62 } : undefined}
    >
      {SAMPLE.map((id) => (
        <span key={id} className="block h-5 w-5 overflow-hidden rounded">
          <LogoMarkPreview site={editor.site} id={id} name="" size={9} />
        </span>
      ))}
    </span>
  );
}

export function LogosLook({ editor }: { editor: PropEditor }) {
  const { props: p, set } = editor;
  const tone = p.logoTone ?? 'mono';
  const height = nearestLogoHeight(p.logoHeight);
  return (
    <PanelSection title="Logo Style">
      <Field label="Colours" k="logoTone" editor={editor} inside>
        <PictureChoice
          inside="Colours"
          label="Colours"
          tall
          value={tone}
          options={[
            {
              value: 'original',
              label: 'Original Colours',
              caption: true,
              picture: <ToneSample editor={editor} mono={false} />,
            },
            {
              value: 'mono',
              label: 'Monochrome',
              caption: true,
              picture: <ToneSample editor={editor} mono />,
            },
          ]}
          onChange={(v) => set({ logoTone: v === 'mono' ? undefined : v })}
        />
      </Field>
      <Field
        label="Logo Height"
        k="logoHeight"
        editor={editor}
        readout={stepReadout(HEIGHT_STEPS, height)}
      >
        <StepSlider
          label="Logo Height"
          value={height}
          steps={HEIGHT_STEPS}
          onChange={(v) => set({ logoHeight: v })}
        />
      </Field>
    </PanelSection>
  );
}
