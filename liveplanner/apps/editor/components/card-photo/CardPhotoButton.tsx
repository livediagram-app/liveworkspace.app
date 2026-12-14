'use client';

// Add from Photo's camera button (docs/specs/026-plan/card-from-photo.md "Where it starts"): at the right end of a
// cell's + Add Card row (on the row's hover and focus on a desktop, always on touch), or beside a slot column's + in
// its head (always). Its hover card names it, with Learn More. Dimmed, still focusable and saying why, on an Offline
// plan and while the browser is offline. On a phone, once the capture screen has been seen here, a press opens the
// camera straight away; cancelling the camera opens the capture screen.
import { useEffect, useRef } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { HoverCard } from '@liveplanner/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { LearnMore } from '@/components/tour/LearnMore';
import type { PlanPalette } from '@/components/plan/plan-palette';
import { CameraIcon } from './photo-icons';
import { firstPhoto } from './card-photo-copies';

export const CARD_PHOTO_HOVER_AI = 'Take or pick a photo and AI suggests the card.';
export const CARD_PHOTO_HOVER_NO_AI = 'Take or pick a photo and fill in the card.';
export const CARD_PHOTO_OFFLINE_PLAN = 'Save this plan to your account to add from a photo.';
export const CARD_PHOTO_OFFLINE = 'You’re offline. Add from Photo needs a connection.';
export const CARD_PHOTO_SEEN_KEY = 'liveplanner:card-photo:seen';

const seen = (): boolean => {
  try {
    return localStorage.getItem(CARD_PHOTO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

export function CardPhotoButton({
  palette,
  aiOn,
  blocked,
  compact = false,
  label = 'Add from Photo',
  className = '',
  onOpen,
}: {
  palette: PlanPalette;
  aiOn: boolean;
  // Why it can't run here just now (an Offline plan, the browser offline): dimmed, and said.
  blocked: 'offline-plan' | 'offline' | null;
  // A slot column's head: a 24 px glyph beside the +.
  compact?: boolean;
  label?: string;
  className?: string;
  // Opens the dialog, with a photo the camera took straight from the button.
  onOpen: (photo?: { file: File; more: boolean }) => void;
}) {
  const phone = useIsMobileViewport();
  const camera = useRef<HTMLInputElement>(null);
  const openRef = useLatest(onOpen);
  // The camera cancelled: the capture screen, so the library is one press away (React names no `cancel` prop).
  useEffect(() => {
    const input = camera.current;
    if (!input) return;
    const cancelled = () => openRef.current();
    input.addEventListener('cancel', cancelled);
    return () => input.removeEventListener('cancel', cancelled);
  }, [openRef]);
  const why =
    blocked === 'offline-plan'
      ? CARD_PHOTO_OFFLINE_PLAN
      : blocked === 'offline'
        ? CARD_PHOTO_OFFLINE
        : aiOn
          ? CARD_PHOTO_HOVER_AI
          : CARD_PHOTO_HOVER_NO_AI;
  const press = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (blocked) return;
    if (phone && seen() && camera.current) {
      camera.current.click();
      return;
    }
    onOpen();
  };
  return (
    <HoverCard
      // The card's name, as the row's: a slot head's button is named for its column (\`label\`), which as a title
      // wrapped the card over two lines.
      title="Add from Photo"
      description={why}
      action={blocked ? undefined : <LearnMore href="/help/plan/card-from-photo/" />}
      className={`shrink-0 ${className}`}
    >
      <span className="inline-flex">
        <button
          type="button"
          data-card-photo-trigger=""
          aria-label={label}
          aria-disabled={blocked ? true : undefined}
          // touch-target: a 44 px box to tap around the glyph (touch-targets.md).
          className={`touch-target relative flex shrink-0 items-center justify-center rounded-md transition focus-visible:outline-2 ${
            compact ? 'size-6' : 'size-7 pointer-coarse:size-11'
          } ${blocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/10'}`}
          style={{ color: palette.muted, outlineColor: palette.focus }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={press}
        >
          <CameraIcon size={compact ? 14 : 16} crossed={blocked === 'offline'} />
        </button>
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          tabIndex={-1}
          onChange={(e) => {
            const { file, more } = firstPhoto(e.target.files);
            e.target.value = '';
            onOpen(file ? { file, more } : undefined);
          }}
        />
      </span>
    </HoverCard>
  );
}
