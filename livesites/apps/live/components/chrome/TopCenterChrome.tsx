import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { OfflineBanner } from '@liveworkspace/workbench/components/chrome/OfflineBanner';
import { usePaletteTrayShown } from '@liveworkspace/workbench/components/chrome/PaletteTray';
import {
  TopCenterBanner,
  TopCenterRow,
  TopCenterStack,
} from '@liveworkspace/workbench/components/chrome/TopCenter';

// What floats at the top of the canvas, laid out as one non-overlapping stack: the Offline banner and the follow-me
// pill.
type TopCenterChromeProps = Pick<
  CanvasProps,
  'readOnly' | 'participantPalette' | 'followingName' | 'onStopFollowing'
>;

export function TopCenterChrome({
  readOnly,
  participantPalette = false,
  followingName,
  onStopFollowing,
}: TopCenterChromeProps) {
  // Anything in the strip's tray (the name tray, say): the stack starts below it, or the tray covers the Offline banner
  // (docs/specs/007-editor/toolbar-layout.md "Layout details").
  const trayShown = usePaletteTrayShown();
  // The strip is on screen for an Editor and for a Participant (docs/specs/013-workspace/share-roles.md): either way
  // the stack starts beneath it.
  const stripShown = !readOnly || participantPalette;
  return (
    <TopCenterStack below={stripShown ? (trayShown ? 'tray' : 'toolbar') : undefined}>
      {/* Offline (docs/specs/007-editor/load-recovery.md "Offline"): first, since it says whether
          anything else on screen is being saved. */}
      <OfflineBanner readOnly={readOnly === true} />
      {/* Follow-me (docs/specs/012-collaboration/follow-me-viewport.md). Shown on every viewport and in Zen mode: being
          moved around by somebody else without being told why is the one state
          this feature must never leave you in. */}
      {followingName ? (
        <TopCenterRow>
          {/* A TopCenterBanner rather than a hand-rolled pill: the stack is `pointer-events-none` and each pill
              re-enables events for itself, or Stop could not be clicked. */}
          <TopCenterBanner tone="live" className="gap-2 px-3 py-1 text-[11px] font-medium">
            <span className="relative flex h-1.5 w-1.5" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
            </span>
            <span className="max-w-[12rem] truncate">Following {followingName}</span>
            <button
              type="button"
              onClick={onStopFollowing}
              className="cursor-pointer rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold transition hover:bg-white/30"
            >
              <span className="text-optical-line">Stop</span>
            </button>
          </TopCenterBanner>
        </TopCenterRow>
      ) : null}
    </TopCenterStack>
  );
}
