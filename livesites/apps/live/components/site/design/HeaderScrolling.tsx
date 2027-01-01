'use client';
// A header's When Scrolling (docs/specs/004-interface-design/site-editor.md "Right panel"; section-library.md "A header
// that stays in view"): Scrolls Away or Stays in View, drawn as two small pages scrolled a little way. The canvas does
// not scroll as a site does, so See It in Preview is under them. The same at every size.
import { Button, lucideGlyph } from '@livesites/ui';
import { lucideEye } from '@liveworkspace/icons/lucide';
import { track } from '@/lib/telemetry';
import type { PropEditor } from '../SiteDesignPanel';
import { usePreview } from '../preview/PreviewButton';
import { PanelSection } from '../site-ui';
import { PictureChoice } from './fields';

const Eye = lucideGlyph(lucideEye, 14);

/** A page scrolled part way: its header gone off the top, or still there and slim. */
function ScrolledPage({ stays }: { stays: boolean }) {
  return (
    <svg viewBox="0 0 74 44" className="h-11 w-full max-w-[74px]" aria-hidden>
      <rect
        x="0.75"
        y="0.75"
        width="72.5"
        height="42.5"
        rx="4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.45"
      />
      {stays ? (
        <g>
          <path
            d="M1.5 5A3.5 3.5 0 0 1 5 1.5h64A3.5 3.5 0 0 1 72.5 5v6.5h-71z"
            fill="currentColor"
          />
          <g className="stroke-white dark:stroke-slate-800" strokeWidth="2" strokeLinecap="round">
            <path d="M7 6.5h10M49 6.5h5M59 6.5h5" />
          </g>
        </g>
      ) : (
        <path
          d="M7 5h7M49 5h4M58 5h4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.35"
        />
      )}
      <path
        d="M7 19h52M7 26h48M7 33h32"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.4"
      />
      <path d="M68 16v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const CHOICES = [
  { value: 'away', label: 'Scrolls Away' },
  { value: 'stays', label: 'Stays in View' },
] as const;

export function HeaderScrolling({ editor }: { editor: PropEditor }) {
  const stays = editor.props.sticky === true;
  const preview = usePreview();
  return (
    <PanelSection title="When Scrolling">
      <PictureChoice
        label="When Scrolling"
        tall
        value={stays ? 'stays' : 'away'}
        options={CHOICES.map((c) => ({
          ...c,
          caption: true,
          picture: <ScrolledPage stays={c.value === 'stays'} />,
        }))}
        onChange={(v) => {
          editor.set({ sticky: v === 'stays' ? true : undefined });
          track('Element', 'Changed', 'SiteHeaderScroll');
        }}
      />
      <p className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
        {stays
          ? 'Slims as visitors scroll, so it never covers much of the page.'
          : 'Leaves with the page, so visitors scroll back up to reach it.'}
      </p>
      <Button
        size="sm"
        variant="secondary"
        className="mt-2 min-h-11 w-full md:min-h-8"
        aria-disabled={preview.disabled || undefined}
        onClick={preview.open}
      >
        <Eye />
        See It in Preview
      </Button>
    </PanelSection>
  );
}
