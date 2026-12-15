'use client';

// Add from Photo on a desktop (card-from-photo.md "The flow", Direction 3): the 720 px dialog whose header is the
// photo and the drop zone, and the sign-in nudge a guest sees in its place.
import { useMemo } from 'react';
import { Button, DialogFooter } from '@liveplanner/ui';
import type { ItemTypeDef } from '@liveplanner/items';
import { DescribeSignIn } from '@/components/describe/DescribePrompt';
import { authHrefWithReturn } from '@/components/chrome/auth-shared';
import { DropZone, Pill, PhotoScrim, ScanLine } from './PhotoBand';
import { PhotoRunStrip } from './PhotoRunStrip';
import { SpinnerIcon } from './photo-icons';
import type { PhotoRun } from './useCardPhotoRun';
import { CARD_PHOTO_SIGN_IN } from './card-photo-words';
import { ReviewActions, KeepPill, OfflineNote, Skeleton, Review } from './photo-review-parts';

export function SignInBody({
  titleId,
  where,
  onClose,
}: {
  titleId: string;
  where: string;
  onClose: () => void;
}) {
  const href = useMemo(
    () =>
      authHrefWithReturn(
        '/sign-in/',
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
      ),
    [],
  );
  return (
    <>
      <div className="relative h-24 border-b border-violet-200 bg-brand-50 dark:border-violet-900 dark:bg-brand-500/10">
        <PhotoScrim
          titleId={titleId}
          title="Add from Photo"
          where={where}
          onClose={onClose}
          light
        />
      </div>
      <DescribeSignIn>{CARD_PHOTO_SIGN_IN}</DescribeSignIn>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" onClick={() => window.location.assign(href)}>
          Sign In
        </Button>
      </DialogFooter>
    </>
  );
}

export type BodyProps = {
  r: PhotoRun;
  titleId: string;
  where: string;
  online: boolean;
  types: readonly ItemTypeDef[];
  source: React.ReactNode;
  readBy: string | null;
  credits: React.ReactNode;
  titleBox: React.RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onChoose: () => void;
  onAdd: (open: boolean) => void;
  onOpenRunCard: (id: string) => void;
};

export function DesktopBody({
  r,
  titleId,
  where,
  online,
  over,
  types,
  source,
  readBy,
  credits,
  titleBox,
  onClose,
  onChoose,
  onAdd,
  onOpenRunCard,
}: BodyProps & { over: boolean }) {
  const withPhoto = (r.step === 'reading' || r.step === 'review') && r.preview;
  return (
    <>
      {withPhoto ? (
        <div
          className={`relative shrink-0 overflow-hidden bg-slate-900 ${r.step === 'reading' ? 'h-[300px]' : 'h-[240px]'} ${over ? 'ring-4 ring-inset ring-brand-500' : ''}`}
        >
          <img
            src={r.preview ?? undefined}
            alt="The photo for this card"
            className="absolute inset-0 size-full object-contain"
          />
          {r.step === 'reading' ? <ScanLine /> : null}
          <PhotoScrim titleId={titleId} title="Add from Photo" where={where} onClose={onClose} />
          <div className="absolute inset-x-3.5 bottom-3.5 flex items-center gap-2">
            {r.step === 'reading' ? (
              <Pill role="status">
                <span className="text-violet-300">
                  <SpinnerIcon />
                </span>
                {r.slow ? 'Still reading… this can take up to 20 seconds.' : 'Reading the photo…'}
              </Pill>
            ) : (
              <KeepPill r={r} label="Keep Photo on Card" />
            )}
            <Pill className="ml-auto" onClick={r.changePhoto}>
              Change Photo
            </Pill>
          </div>
        </div>
      ) : (
        <div
          className={`relative shrink-0 border-b border-violet-200 bg-brand-50 pb-6 dark:border-violet-900/70 dark:bg-brand-500/10 ${
            r.step === 'next' ? 'min-h-[240px]' : 'min-h-[260px]'
          }`}
        >
          <PhotoScrim
            titleId={titleId}
            title="Add from Photo"
            where={where}
            onClose={onClose}
            light
          />
          {r.preparing ? (
            <div className="flex h-[200px] items-center justify-center pt-10 text-[13px] text-slate-600 dark:text-slate-300">
              <SpinnerIcon />
              <span className="ml-2">Preparing the photo…</span>
            </div>
          ) : (
            <DropZone
              over={over}
              lead={r.step === 'next' ? r.added : null}
              said={r.bandSaid}
              next={r.step === 'next'}
              onChoose={onChoose}
            />
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3.5 pt-3">
        {r.step === 'capture' || r.step === 'next' ? (
          !online ? (
            <OfflineNote />
          ) : (
            source
          )
        ) : r.step === 'reading' ? (
          <Skeleton />
        ) : r.review ? (
          <Review
            r={r}
            types={types}
            credits={credits}
            titleBox={titleBox}
            phone={false}
            onChoose={onChoose}
            onAdd={onAdd}
          />
        ) : null}
      </div>
      {r.step === 'next' ? (
        <PhotoRunStrip run={r.run} phone={false} onOpen={onOpenRunCard} />
      ) : null}
      <DialogFooter>
        {r.step === 'reading' ? (
          <>
            <Button variant="ghost" size="sm" className="mr-auto" onClick={r.fillIn}>
              Fill In Myself
            </Button>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" disabled>
              Add Card
            </Button>
          </>
        ) : r.step === 'review' ? (
          <ReviewActions r={r} readBy={readBy} onClose={onClose} onAdd={onAdd} />
        ) : r.step === 'next' ? (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
