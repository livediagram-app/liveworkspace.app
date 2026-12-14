'use client';

// "Following Alex" with Stop (docs/specs/012-collaboration/follow-me-viewport.md "Starting and stopping"), at the top
// of the canvas while this screen follows someone. Shown on every tab kind and on a phone: being moved about by
// somebody else without being told why is the one state Follow must never leave a person in. A scroll of your own
// also ends it, silently; this is the explicit door, not the only one. The dot holds still: it marks the state, it
// does not ask to be looked at.
import {
  TopCenterBanner,
  TopCenterRow,
} from '@liveworkspace/workbench/components/chrome/TopCenter';
import { useEditorContext } from '@/app/project/[id]/EditorContext';

export function FollowingPill() {
  const { followMe, livePresence } = useEditorContext();
  const followingId = followMe.followingId;
  if (!followingId) return null;
  const name = livePresence.find((p) => p.id === followingId)?.name ?? 'Someone';
  return (
    <TopCenterRow>
      {/* A TopCenterBanner, which takes the pointer itself: the stack around it lets every press through. */}
      <TopCenterBanner tone="live" className="gap-2 px-3 py-1 text-[11px] font-medium">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-white" />
        <span role="status" className="max-w-[12rem] truncate">
          Following {name}
        </span>
        <button
          type="button"
          onClick={followMe.stopFollowing}
          aria-label={`Stop following ${name}`}
          className="cursor-pointer rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold transition hover:bg-white/30"
        >
          <span className="text-optical-line">Stop</span>
        </button>
      </TopCenterBanner>
    </TopCenterRow>
  );
}
