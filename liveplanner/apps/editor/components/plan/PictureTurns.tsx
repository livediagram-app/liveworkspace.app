'use client';

// Turning a card's picture (docs/specs/026-plan/item-types.md "Turning a picture"): Rotate Left, Rotate Right and
// Flip, the three icon buttons on the left of an Image field's row (Replace and Remove on its right), and the hook that
// turns a picture, keeps which turn is saving and says a failure. AttachmentsField's row menu runs the same hook.
import { useRef, useState } from 'react';
import { Button, lucideGlyph, Tooltip } from '@liveplanner/ui';
import {
  lucideFlipHorizontal2,
  lucideRotateCcw,
  lucideRotateCw,
} from '@liveworkspace/icons/lucide';
import type { ImageLimitRefusal } from '@liveworkspace/subscription-ui/images';
import {
  ImageUploadError,
  apiTurnImage,
  type ImageSummary,
  type ImagesScope,
} from '@/lib/api/images';
import type { PictureTurn } from '@/lib/picture-turn';
import { track } from '@/lib/telemetry';

const LeftIcon = lucideGlyph(lucideRotateCcw, 14);
const RightIcon = lucideGlyph(lucideRotateCw, 14);
const FlipIcon = lucideGlyph(lucideFlipHorizontal2, 14);

/** Each turn's name (its tooltip and accessible name), what the picture reads while it saves, what is announced. */
export const PICTURE_TURNS: readonly {
  turn: PictureTurn;
  label: string;
  saving: string;
  done: string;
}[] = [
  { turn: 'left', label: 'Rotate Left', saving: 'Rotating…', done: 'Image rotated left' },
  { turn: 'right', label: 'Rotate Right', saving: 'Rotating…', done: 'Image rotated right' },
  { turn: 'flip', label: 'Flip', saving: 'Flipping…', done: 'Image flipped' },
];

/** A turn's icon: a turning arrow anticlockwise or clockwise, or the mirror. */
export function TurnIcon({ turn }: { turn: PictureTurn }) {
  if (turn === 'left') return <LeftIcon />;
  if (turn === 'right') return <RightIcon />;
  return <FlipIcon />;
}

export const TURN_FAILED = "The image couldn't be turned. Try again.";

/** A turn under way, and what went wrong with the last one. `run` turns picture `imageId` and hands the turned
 *  picture to `onTurned` (which saves it), announcing it; one turn at a time. */
export function usePictureTurn(
  scope: ImagesScope | null | undefined,
  announce?: (message: string) => void,
) {
  const [turning, setTurning] = useState<PictureTurn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<ImageLimitRefusal | null>(null);
  // Held apart from state, so two presses in one frame start one turn.
  const busy = useRef(false);

  const run = async (
    imageId: string,
    turn: PictureTurn,
    onTurned: (image: ImageSummary) => void,
    name?: string,
  ) => {
    if (!scope || busy.current) return;
    busy.current = true;
    setTurning(turn);
    setError(null);
    setLimit(null);
    try {
      const image = await apiTurnImage(scope, imageId, turn, name);
      onTurned(image);
      announce?.(PICTURE_TURNS.find((t) => t.turn === turn)!.done);
      track('Plan', 'Changed', 'CardImage');
    } catch (err) {
      const failure = err instanceof ImageUploadError ? err : null;
      if (failure?.limit) setLimit(failure.limit);
      else
        setError(
          failure && failure.code !== 'unreadable' && failure.code !== 'upload_failed'
            ? failure.message
            : TURN_FAILED,
        );
    } finally {
      busy.current = false;
      setTurning(null);
    }
  };
  const clear = () => {
    setError(null);
    setLimit(null);
  };
  return { turning, error, limit, run, clear };
}

const TURN_BUTTON =
  'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default motion-reduce:transition-none pointer-coarse:h-11 pointer-coarse:w-11 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50';

/** Rotate Left, Rotate Right and Flip as a group of icon buttons, each named by its tooltip and aria-label. Busy (they
 *  keep focus) while a turn saves; disabled when nothing can be turned. */
export function PictureTurnButtons({
  turning,
  disabled,
  onTurn,
}: {
  turning: PictureTurn | null;
  disabled: boolean;
  onTurn: (turn: PictureTurn) => void;
}) {
  return (
    <div role="group" aria-label="Turn image" className="flex items-center gap-0.5">
      {PICTURE_TURNS.map(({ turn, label }) => (
        <Tooltip key={turn} label={label}>
          <Button
            variant="none"
            aria-label={label}
            className={TURN_BUTTON}
            disabled={disabled}
            busy={turning !== null}
            onClick={() => onTurn(turn)}
          >
            <span
              aria-hidden
              className={turning === turn ? 'animate-pulse motion-reduce:animate-none' : ''}
            >
              <TurnIcon turn={turn} />
            </span>
          </Button>
        </Tooltip>
      ))}
    </div>
  );
}
