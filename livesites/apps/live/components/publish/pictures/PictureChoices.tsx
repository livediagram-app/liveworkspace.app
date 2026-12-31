'use client';
// The pictures a Site Pictures window offers (docs/specs/040-publishing/publishing.md "Site Pictures"): a choice is the
// picture itself, square for a favicon and landscape for a shared link, ringed and ticked when it is the one in use;
// All opens the image picker; Upload a Picture takes a file.
import { useRef, type ReactNode } from 'react';
import { Button, Tooltip, lucideGlyph } from '@livesites/ui';
import { lucideCheck, lucideImages } from '@liveworkspace/icons/lucide';
import type { SitePictureKind } from '@livesites/design/site';
import { UPLOAD_ACCEPT_ATTR } from '@/lib/upload-image';
import { useShownPicture } from '@/components/site/pictures/site-pictures';

const Tick = lucideGlyph(lucideCheck, 12);
const All = lucideGlyph(lucideImages, 18);

const SHAPE: Readonly<Record<SitePictureKind, string>> = {
  favicon: 'size-16',
  social: 'aspect-[1200/630] w-full',
};

const TILE =
  'relative block shrink-0 cursor-pointer rounded-xl bg-slate-100 transition-shadow duration-micro focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none dark:bg-slate-800';
// A tile that isn't the one in use: its ring darkens under the pointer, which would hide the chosen one's.
const IDLE =
  'ring-1 ring-slate-900/10 hover:ring-2 hover:ring-slate-400 dark:ring-white/12 dark:hover:ring-slate-500';

/** A small heading over a group of choices. */
export function ChoicesLabel({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h4 id={id} className="text-xs font-medium text-slate-600 dark:text-slate-300">
      {children}
    </h4>
  );
}

/** One of the editor's own pictures, or a web one, filling its box; a quiet pulse while it is fetched. */
export function ShownPicture({ ownerId, src }: { ownerId: string | null; src: string }) {
  const shown = useShownPicture(ownerId, src);
  return shown ? (
    <img src={shown} alt="" draggable={false} className="block size-full object-cover" />
  ) : (
    <span className="block size-full animate-pulse bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
  );
}

export function PictureChoice({
  kind,
  label,
  chosen,
  disabled,
  onChoose,
  children,
}: {
  kind: SitePictureKind;
  label: string;
  chosen: boolean;
  disabled: boolean;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={chosen}
        disabled={disabled}
        onClick={onChoose}
        className={`${TILE} ${SHAPE[kind]} ${chosen ? 'ring-2 ring-brand-600 dark:ring-brand-400' : IDLE}`}
      >
        <span className="block size-full overflow-hidden rounded-xl">{children}</span>
        {chosen ? (
          <span
            aria-hidden
            className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full bg-brand-700 text-white ring-2 ring-white dark:bg-brand-600 dark:ring-slate-900"
          >
            <Tick />
          </span>
        ) : null}
      </button>
    </Tooltip>
  );
}

/** Opens the image picker: "All 14", or "All" until the gallery is counted. */
export function AllPictures({
  kind,
  count,
  disabled,
  onOpen,
}: {
  kind: SitePictureKind;
  count: number | null;
  disabled: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      disabled={disabled}
      onClick={onOpen}
      className={`${TILE} ${SHAPE[kind]} ${IDLE} text-slate-600 dark:text-slate-300`}
    >
      <span className="flex size-full flex-col items-center justify-center gap-1 text-xs font-medium">
        <All aria-hidden />
        <span className="tabular-nums">{count ? `All ${count}` : 'All'}</span>
      </span>
      <span className="sr-only"> pictures</span>
    </button>
  );
}

export function UploadButton({
  label,
  busy,
  onFile,
}: {
  label: string;
  busy: boolean;
  onFile: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button size="sm" variant="secondary" busy={busy} onClick={() => input.current?.click()}>
        {busy ? 'Uploading' : label}
      </Button>
      <input
        ref={input}
        type="file"
        accept={UPLOAD_ACCEPT_ATTR}
        // The button is the one control: the field itself is out of sight and of every reader's way.
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // The same file may be chosen again after a problem.
          e.currentTarget.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}
