'use client';

// The review's parts both layouts share (card-from-photo.md "The checklist", "When no AI is available"): the note,
// callout, type chip and checklist, Keep Photo, the skeleton while reading, and the Add Card row.
import { Button, ChevronDownIcon, SparkleIcon } from '@liveplanner/ui';
import { Callout } from '@liveworkspace/ui/callout';
import type { ItemTypeDef } from '@liveplanner/items';
import { reviewTitle } from './card-photo-review';
import { KeepSwitch } from './PhotoBand';
import { PhotoChecklist } from './PhotoChecklist';
import { ExpandIcon } from './photo-icons';
import type { PhotoRun } from './useCardPhotoRun';
import { NEEDS_TITLE, openAiSettings } from './card-photo-words';

export function ReviewActions({
  r,
  readBy,
  onClose,
  onAdd,
}: {
  r: PhotoRun;
  readBy: string | null;
  onClose: () => void;
  onAdd: (open: boolean) => void;
}) {
  const titled = !!(r.review && reviewTitle(r.review));
  return (
    <>
      <span className="mr-auto flex min-w-0 flex-col text-[12px]">
        {r.addSaid ? (
          <span role="alert" className="text-rose-700 dark:text-rose-300">
            {r.addSaid}
          </span>
        ) : !titled ? (
          <span className="text-slate-500 dark:text-slate-400">{NEEDS_TITLE}</span>
        ) : readBy ? (
          <span className="truncate text-slate-500 dark:text-slate-400">{readBy}</span>
        ) : null}
      </span>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Add and Open"
        title="Add and Open"
        disabled={!titled || r.adding}
        onClick={() => onAdd(true)}
      >
        <ExpandIcon />
      </Button>
      <Button
        variant="primary"
        size="sm"
        busy={r.adding}
        disabled={!titled}
        onClick={() => onAdd(false)}
      >
        {r.adding ? 'Adding…' : 'Add Card'}
      </Button>
    </>
  );
}

export function KeepPill({ r, label }: { r: PhotoRun; label: string }) {
  if (r.home.kind === 'none')
    return (
      <KeepSwitch on={false} disabled onChange={() => {}}>
        Photo won’t be kept
      </KeepSwitch>
    );
  return (
    <KeepSwitch on={r.keep} onChange={r.setKeep}>
      {label}
    </KeepSwitch>
  );
}

export function OfflineNote() {
  return (
    <Callout tone="warning" role="status">
      You’re offline. Add from Photo needs a connection.
    </Callout>
  );
}

export function Skeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      {['70%', '90%', '40%', '25%'].map((w, i) => (
        <div
          key={i}
          className="grid grid-cols-[24px_96px_minmax(0,1fr)] items-center gap-2.5 border-b border-slate-100 py-3 last:border-b-0 dark:border-slate-800"
        >
          <span className="size-[18px] animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
          <span className="h-2.5 w-14 rounded bg-slate-200 dark:bg-slate-700" />
          <span
            className="h-2.5 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700"
            style={{ width: w }}
          />
        </div>
      ))}
    </div>
  );
}

/** The review's note, callout, type chip and checklist (both layouts). */
export function Review({
  r,
  types,
  credits,
  titleBox,
  phone,
  onChoose,
  onAdd,
}: {
  r: PhotoRun;
  types: readonly ItemTypeDef[];
  credits: React.ReactNode;
  titleBox: React.RefObject<HTMLInputElement | null>;
  phone: boolean;
  onChoose: () => void;
  onAdd: (open: boolean) => void;
}) {
  const review = r.review!;
  const suggested = review.rows.some((row) => row.suggested);
  const kept = r.home.kind !== 'none';
  return (
    <div className="flex flex-col gap-2">
      {r.callout ? (
        <PhotoCalloutView r={r} phone={phone} credits={credits} onChoose={onChoose} />
      ) : null}
      <div className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
        {suggested ? (
          <>
            <span className="text-violet-600 dark:text-violet-300">
              <SparkleIcon size={14} aria-hidden />
            </span>
            <span>
              <b className="text-slate-900 dark:text-slate-50">Suggested by AI</b>
              {phone
                ? null
                : ' Untick what’s wrong, click to change. Nothing is added until Add Card.'}
            </span>
          </>
        ) : (
          <span>
            {kept && r.keep
              ? 'Fill in the card. The photo is kept on the card.'
              : 'Fill in the card.'}
          </span>
        )}
        <TypeChip types={types} value={r.typeId} onPick={r.pickType} />
      </div>
      {r.home.kind === 'none' ? (
        <p className="m-0 text-[12px] text-slate-600 dark:text-slate-300">
          {r.type.label} cards can’t hold photos, so this one won’t be kept. An Editor can turn on
          Attachments in Card Types.
        </p>
      ) : null}
      <PhotoChecklist
        rows={review.rows}
        type={r.type}
        phone={phone}
        titleRef={titleBox}
        onToggle={r.toggle}
        onChange={r.change}
        onWrong={r.mark}
        onEnter={onAdd}
      />
      {r.home.kind === 'turn-on' && r.keep ? (
        <p className="m-0 text-[12px] text-slate-600 dark:text-slate-300">
          {r.type.label} cards will gain Attachments to hold the photo.
        </p>
      ) : null}
    </div>
  );
}

function TypeChip({
  types,
  value,
  onPick,
}: {
  types: readonly ItemTypeDef[];
  value: string;
  onPick: (id: string) => void;
}) {
  const type = types.find((t) => t.id === value);
  return (
    <label className="relative ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[12px] font-medium text-slate-700 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-700 pointer-coarse:min-h-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
      <span aria-hidden className="size-3.5 rounded" style={{ backgroundColor: type?.color }} />
      {type?.label}
      <ChevronDownIcon size={11} />
      <select
        aria-label={`Card type: ${type?.label ?? ''}`}
        value={value}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => onPick(e.target.value)}
      >
        {types.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function PhotoCalloutView({
  r,
  phone,
  credits,
  onChoose,
}: {
  r: PhotoRun;
  phone: boolean;
  credits: React.ReactNode;
  onChoose: () => void;
}) {
  const c = r.callout!;
  switch (c.kind) {
    case 'credits':
      return <>{credits}</>;
    case 'unavailable':
      return (
        <Callout tone="info" role="status">
          {c.text}
        </Callout>
      );
    case 'offline':
      return (
        <Callout tone="warning" role="alert" action={{ label: 'Retry', onSelect: r.retry }}>
          {c.text}
        </Callout>
      );
    case 'failed':
      return (
        <Callout tone="warning" role="alert" action={{ label: 'Try Again', onSelect: r.retry }}>
          {c.text}
        </Callout>
      );
    case 'limit':
      return (
        <Callout
          tone="warning"
          role="alert"
          action={{ label: 'Setup Key', onSelect: openAiSettings }}
        >
          {c.text}
        </Callout>
      );
    case 'key':
      return (
        <Callout tone="error" role="alert" action={{ label: 'Fix Key', onSelect: openAiSettings }}>
          {c.text}
        </Callout>
      );
    case 'unreadable':
      return (
        <Callout
          tone="info"
          role="alert"
          action={{
            label: phone ? 'Retake' : 'Choose Another',
            onSelect: phone ? r.changePhoto : onChoose,
          }}
        >
          {c.text}
        </Callout>
      );
  }
}
