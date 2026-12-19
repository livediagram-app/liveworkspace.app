'use client';

// Add from Photo on a phone (card-from-photo.md "On a phone"): the photo fills the screen, the review rises in a bottom
// sheet, and Add Card is a split button whose camera half adds and takes another.
import { useRef, useState } from 'react';
import { Button } from '@liveplanner/ui';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { Callout } from '@liveworkspace/ui/callout';
import { reviewTitle } from './card-photo-review';
import { Pill, PhotoScrim, ScanLine } from './PhotoBand';
import { PhotoRunStrip } from './PhotoRunStrip';
import { CameraIcon, SpinnerIcon } from './photo-icons';
import type { CardPhotoAt } from './card-photo-words';
import type { BodyProps } from './CardPhotoDesktop';
import { KeepPill, OfflineNote, Review } from './photo-review-parts';

export function PhoneBody({
  r,
  titleId,
  where,
  online,
  types,
  source,
  readBy,
  credits,
  titleBox,
  onClose,
  onTake,
  onChoose,
  onAdd,
  onAddAnother,
  onOpenRunCard,
}: BodyProps & {
  at: CardPhotoAt;
  onTake: () => void;
  onAddAnother: () => void;
}) {
  const [full, setFull] = useState(false);
  const drag = useRef<number | null>(null);
  const top = (
    <div className="absolute inset-x-0 top-0 z-[2]">
      <PhotoScrim titleId={titleId} title="Add from Photo" where={where} onClose={onClose} />
    </div>
  );
  const sheet =
    'absolute inset-x-0 bottom-0 z-[3] flex flex-col rounded-t-[22px] bg-white shadow-[0_-10px_30px_rgba(2,6,23,0.35)] dark:bg-slate-900';
  const handle = (
    <button
      type="button"
      aria-label={full ? 'Show the photo' : 'Show the whole review'}
      className="touch-target relative mx-auto mt-2 block h-1.5 w-10 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600"
      onClick={() => setFull((f) => !f)}
      onPointerDown={(e) => {
        drag.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (drag.current === null) return;
        const moved = e.clientY - drag.current;
        drag.current = null;
        if (moved < -40) setFull(true);
        if (moved > 40) setFull(false);
      }}
    />
  );
  const photo = r.preview ? (
    <img
      src={r.preview}
      alt="The photo for this card"
      className="absolute inset-0 size-full object-contain"
    />
  ) : null;
  const big = 'min-h-[60px] w-full justify-center text-[16px]';

  if (r.step === 'reading')
    return (
      <div className="relative min-h-0 flex-1 bg-slate-950">
        <div className="absolute inset-x-0 top-0 bottom-[172px] overflow-hidden">
          {photo}
          <ScanLine />
          <div className="absolute inset-x-0 bottom-9 flex justify-center">
            <Pill role="status">
              <span className="text-violet-300">
                <SpinnerIcon />
              </span>
              {r.slow ? 'Still reading… up to 20 seconds.' : 'Reading the photo…'}
            </Pill>
          </div>
        </div>
        {top}
        <div className={`${sheet} h-[172px]`}>
          {handle}
          <div aria-hidden className="flex flex-col gap-2.5 px-4 pt-2.5">
            <span className="h-4 w-4/5 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
            <span className="h-2.5 w-1/2 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
          </div>
          <div className="mt-auto flex items-center gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            <Button variant="ghost" size="md" onClick={r.fillIn}>
              Fill In Myself
            </Button>
            <Button variant="secondary" size="md" className="ml-auto" onClick={r.changePhoto}>
              Retake
            </Button>
            <Button variant="secondary" size="md" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );

  if (r.step === 'review' && r.review)
    return (
      <div className="relative min-h-0 flex-1 bg-slate-950">
        {full ? null : (
          <div className="absolute inset-x-0 top-0 bottom-[60%] overflow-hidden">
            {photo}
            <div className="absolute bottom-9 left-3 flex gap-2">
              <KeepPill r={r} label="Keep Photo" />
              <Pill onClick={r.changePhoto}>Retake</Pill>
            </div>
          </div>
        )}
        {full ? null : top}
        <div className={`${sheet} ${full ? 'top-0 rounded-none' : 'h-[60%]'}`}>
          {full ? (
            <div className="flex items-center gap-2.5 border-b border-slate-100 py-2.5 pl-4 pr-2 dark:border-slate-800">
              {r.preview ? (
                <img src={r.preview} alt="" className="h-[42px] w-14 rounded-lg object-cover" />
              ) : null}
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="m-0 text-[16px] font-bold text-slate-900 dark:text-slate-50"
                >
                  Add from Photo
                </h2>
                <p className="m-0 truncate text-[12px] text-slate-500 dark:text-slate-400">
                  {where}
                </p>
              </div>
              <HeaderCloseWell
                help={<HelpArticleLink article="planCardFromPhoto" variant="header" />}
                onClose={onClose}
              />
            </div>
          ) : null}
          {handle}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2 pt-1">
            <Review
              r={r}
              types={types}
              credits={credits}
              titleBox={titleBox}
              phone
              onChoose={onChoose}
              onAdd={onAdd}
            />
            {readBy ? (
              <p className="m-0 pt-2.5 text-[12px] text-slate-500 dark:text-slate-400">{readBy}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            {r.addSaid ? (
              <p role="alert" className="m-0 text-[13px] text-rose-700 dark:text-rose-300">
                {r.addSaid}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="md" onClick={onClose}>
                Cancel
              </Button>
              <div className="ml-auto flex flex-1 items-stretch">
                <Button
                  variant="primary"
                  size="md"
                  busy={r.adding}
                  disabled={!reviewTitle(r.review)}
                  className="flex-1 justify-center rounded-r-none"
                  onClick={() => onAdd(false)}
                >
                  {r.adding ? 'Adding…' : 'Add Card'}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  aria-label="Add Card and Take Another"
                  disabled={!reviewTitle(r.review) || r.adding}
                  className="rounded-l-none border-l border-l-white/35"
                  onClick={onAddAnother}
                >
                  <CameraIcon size={18} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );

  // Capture, first use, and the next photo of the run.
  return (
    <div className="relative min-h-0 flex-1 bg-slate-950">
      {top}
      {r.step === 'next' && r.added ? (
        <Callout tone="success" role="status" className="absolute inset-x-4 top-24 z-[2]">
          {r.added}
        </Callout>
      ) : (
        <div className="absolute inset-x-10 top-[18%] flex h-[34%] flex-col items-center justify-center gap-2.5 rounded-[22px] border-2 border-dashed border-violet-300/60 text-violet-300">
          {r.preparing ? <SpinnerIcon size={24} /> : <CameraIcon size={36} />}
          <p className="m-0 max-w-[220px] text-center text-[15px] text-slate-200">
            {r.preparing ? 'Preparing the photo…' : 'Fill the frame with the object, in good light'}
          </p>
        </div>
      )}
      <div className={sheet}>
        {handle}
        <div className="flex flex-col gap-3 px-4 pb-6 pt-2.5">
          {r.bandSaid ? (
            <p role="alert" className="m-0 text-[13px] text-rose-700 dark:text-rose-300">
              {r.bandSaid}
            </p>
          ) : null}
          {r.step === 'next' ? <PhotoRunStrip run={r.run} phone onOpen={onOpenRunCard} /> : null}
          {!online ? <OfflineNote /> : null}
          <Button variant="primary" size="md" className={big} onClick={onTake}>
            <CameraIcon size={18} />
            {r.step === 'next' ? 'Take Another' : 'Take Photo'}
          </Button>
          <Button variant="secondary" size="md" className={big} onClick={onChoose}>
            Choose Photo
          </Button>
          {r.step === 'next' ? (
            <Button variant="secondary" size="md" className={big} onClick={onClose}>
              Close
            </Button>
          ) : (
            source
          )}
        </div>
      </div>
    </div>
  );
}
