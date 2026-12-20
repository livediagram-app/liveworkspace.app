'use client';
// A site tab's view switches in the bottom-right cluster, beside Zoom (docs/specs/004-interface-design/site-editor.md
// "The chrome"): Show Tablet and Preview Dark (while Dark Mode for Visitors is not Always), named on a wide desktop as
// the cluster's other buttons are. On a phone, one button steps through the width drawn, and Design opens the
// selection's settings while something is selected; Preview Dark is Theme Studio's there.
import type { ReactNode } from 'react';
import {
  lucideMonitor,
  lucideSlidersHorizontal,
  lucideSmartphone,
  lucideSunMoon,
  lucideTablet,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesite/ui';
import { ClusterStrip } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useDockNames } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { Breakpoint } from '@livesite/design/site';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';

const DarkIcon = lucideGlyph(lucideSunMoon, 18);
const DesignIcon = lucideGlyph(lucideSlidersHorizontal, 18);
const FRAME_ICONS: Record<Breakpoint, ReturnType<typeof lucideGlyph>> = {
  desktop: lucideGlyph(lucideMonitor, 18),
  tablet: lucideGlyph(lucideTablet, 18),
  phone: lucideGlyph(lucideSmartphone, 18),
};
const FRAME_LABELS: Record<Breakpoint, string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};
const NEXT_FRAME: Record<Breakpoint, Breakpoint> = {
  phone: 'desktop',
  desktop: 'tablet',
  tablet: 'phone',
};
const PRESSED =
  'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:hover:bg-brand-500/25';

function ViewButton({
  label,
  description,
  icon,
  named,
  pressed,
  onClick,
  testId,
  first,
  disabled,
}: {
  label: string;
  description: string;
  icon: ReactNode;
  named: boolean;
  pressed?: boolean;
  onClick: () => void;
  testId?: string;
  first: boolean;
  disabled?: boolean;
}) {
  return (
    <HoverCard title={label} description={description}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        data-testid={testId}
        disabled={disabled}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onClick}
        className={`flex h-11 items-center justify-center transition disabled:cursor-not-allowed disabled:opacity-40 ${
          named ? 'gap-2 px-3.5 text-sm font-medium' : 'w-11'
        } ${first ? '' : 'border-l border-slate-100 dark:border-slate-800'} ${pressed ? PRESSED : CLUSTER_CONTROL_REST}`}
      >
        {icon}
        {named ? <span aria-hidden>{label}</span> : null}
      </button>
    </HoverCard>
  );
}

export function SiteViewControls() {
  const { site, canEdit } = useSite();
  const phone = useIsMobileViewport();
  const named = useDockNames();
  const tablet = useSiteEditor((s) => s.tablet);
  const scheme = useSiteEditor((s) => s.scheme);
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const selection = useSiteEditor((s) => s.selection);
  const panel = useSiteEditor((s) => s.panel);
  if (!site) return null;
  if (phone) {
    const Current = FRAME_ICONS[breakpoint];
    return (
      <ClusterStrip>
        <ViewButton
          first
          named={false}
          label={`${FRAME_LABELS[breakpoint]} Width`}
          description={`Showing the page at ${FRAME_LABELS[breakpoint]} width. Press for ${FRAME_LABELS[NEXT_FRAME[breakpoint]]}.`}
          icon={<Current />}
          onClick={() => setSiteEditor({ breakpoint: NEXT_FRAME[breakpoint] })}
        />
        {canEdit && selection ? (
          <ViewButton
            first={false}
            named={false}
            label="Design"
            description="Settings for what is selected."
            icon={<DesignIcon />}
            pressed={panel === 'design'}
            onClick={() => setSiteEditor({ panel: panel === 'design' ? null : 'design' })}
          />
        ) : null}
      </ClusterStrip>
    );
  }
  const darkMode = site.theme.darkMode ?? 'off';
  const TabletIcon = FRAME_ICONS.tablet;
  return (
    <ClusterStrip>
      <ViewButton
        first
        named={named}
        label={tablet ? 'Hide Tablet' : 'Show Tablet'}
        description="Draw each page at Tablet width between Desktop and Phone."
        icon={<TabletIcon />}
        pressed={tablet}
        onClick={() => setSiteEditor({ tablet: !tablet })}
        testId="site-show-tablet"
      />
      {darkMode === 'always' ? null : (
        <ViewButton
          first={false}
          named={named}
          label="Preview Dark"
          description={
            darkMode === 'off'
              ? "Draw the frames in the site's dark palette. Visitors see it once Dark Mode for Visitors is on in Theme. Changes nothing on the site."
              : "Draw the frames in the site's dark palette, as a visitor whose device is set to dark sees it. Changes nothing on the site."
          }
          icon={<DarkIcon />}
          pressed={scheme === 'dark'}
          onClick={() => setSiteEditor({ scheme: scheme === 'dark' ? 'light' : 'dark' })}
          testId="site-preview-dark"
        />
      )}
    </ClusterStrip>
  );
}
