'use client';

// The New menu (liveworkspace/docs/specs/004-index/one-explorer.md "The New menu's rows", Work Tracker 1678): every
// New and Create menu the Explorer opens is one list of full-width rows. Each app's New is a row (a 32 px tile tinted
// in the app's accent with its logo, "New <Kind>" over a line saying what it makes or where it lands), New Folder or
// New Subfolder the same row on a slate tile, then a hairline and New Project (NewProjectItem). In no app every app's
// kind is offered (createChoices); in an app, the host's alone. On a phone the menu rises as a bottom sheet
// (PortalMenu `create`).

import { BRAND_APPS, BrandMark } from '@liveworkspace/brand';
import type { App } from '@liveworkspace/index-client';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { useFiles } from '../files/context';
import { CaretDownIcon, FolderOutlineIcon, UploadIcon } from '../ui/icons';
import { MenuGroupSeparator, PortalMenu } from '../ui/Menu';
import type { Placement } from '../types';
import {
  APP_CREATE_VARIANTS,
  createPlace,
  newFolderLine,
  newItemLine,
  newItemName,
} from '../words';
import { useExplorer } from './context';
import { NewProjectItem } from './NewProjectItem';

/** New Folder, or New Subfolder inside a folder, where the menu offers one. */
export type NewFolderChoice = { label: string; onCreate: () => void };

// A row: 8 by 10 px, 8 px corners, a 12 px gap; 52 px tall on a phone's sheet. A slate wash pointed at, a deeper one
// pressed, the wash and a brand ring inside its corners focused from the keyboard.
const ROW =
  'flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none transition-colors duration-micro hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 active:hover:bg-slate-200/80 max-sm:py-2.5 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800 dark:focus-visible:ring-brand-400 dark:active:hover:bg-slate-700/80';

const TILE = 'flex size-8 shrink-0 items-center justify-center rounded-lg';

/** An app's accent as its tile's tint: 10% in light, 18% in dark. */
export function tileTint(app: App): CSSProperties {
  const { light, dark } = BRAND_APPS[app].lockup;
  return {
    '--tile': `color-mix(in srgb, ${light.accent} 10%, transparent)`,
    '--tile-dark': `color-mix(in srgb, ${dark.accent} 18%, transparent)`,
  } as CSSProperties;
}

/** One option: its tile, its name over its line. Named by its name alone; the line is its description. */
export function CreateRow({
  name,
  line,
  tile,
  onClick,
  data,
}: {
  name: string;
  line: string;
  tile: ReactNode;
  onClick: () => void;
  data?: string;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={onClick}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-line`}
      data-create-row={data ?? ''}
      className={ROW}
    >
      {tile}
      {/* Both may wrap; neither truncates (every name and line holds one line at 280 px). */}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span
          id={`${id}-name`}
          className="text-[13px] leading-tight font-semibold text-slate-900 dark:text-slate-50"
        >
          {name}
        </span>
        <span
          id={`${id}-line`}
          className="text-[11.5px] leading-[1.35] text-slate-600 dark:text-slate-400"
        >
          {line}
        </span>
      </span>
    </button>
  );
}

function AppTile({ app }: { app: App }) {
  const { renderAppLogo } = useExplorer();
  return (
    <span
      aria-hidden
      data-app-tile={app}
      style={tileTint(app)}
      className={`${TILE} bg-[var(--tile)] dark:bg-[var(--tile-dark)] [&_svg]:size-[18px]`}
    >
      {renderAppLogo ? renderAppLogo(app) : <BrandMark app={app} />}
    </span>
  );
}

function FolderTile() {
  return (
    <span
      aria-hidden
      data-folder-tile=""
      className={`${TILE} bg-slate-500/10 text-slate-500 dark:bg-slate-400/18 dark:text-slate-400`}
    >
      <FolderOutlineIcon size={18} />
    </span>
  );
}

function UploadTile() {
  return (
    <span
      aria-hidden
      data-upload-tile=""
      className={`${TILE} bg-slate-500/10 text-slate-500 dark:bg-slate-400/18 dark:text-slate-400`}
    >
      <UploadIcon size={18} />
    </span>
  );
}

/** Upload Files for a place, or null where none can be added. A guest's leads to signing in (files/context.tsx). */
function useUpload(place: Placement | null | undefined): (() => void) | null {
  const { uploads, choose } = useFiles();
  return place && uploads ? () => choose(place) : null;
}

/** An app's New row, then a row for each of its other ways to make its kind (APP_CREATE_VARIANTS). */
function AppRows({
  app,
  line,
  onPick,
}: {
  app: App;
  line: string;
  onPick: (app: App, variant?: string) => void;
}) {
  return (
    <>
      <CreateRow
        data={app}
        name={newItemName(app)}
        line={line}
        tile={<AppTile app={app} />}
        onClick={() => onPick(app)}
      />
      {(APP_CREATE_VARIANTS[app] ?? []).map((v) => (
        <CreateRow
          key={v.id}
          data={`${app}:${v.id}`}
          name={v.name}
          line={v.line}
          tile={<AppTile app={app} />}
          onClick={() => onPick(app, v.id)}
        />
      ))}
    </>
  );
}

/** The menu's rows: each app's New, then New Folder where it applies, then Upload Files, then New Project under a
 *  hairline. */
export function NewChoices({
  apps,
  onPick,
  folder,
  onUpload,
}: {
  apps: readonly App[];
  onPick: (app: App, variant?: string) => void;
  folder?: NewFolderChoice | null;
  onUpload?: (() => void) | null;
}) {
  const { view } = useExplorer();
  const place = createPlace(view);
  const everyApp = apps.length > 1;
  return (
    <>
      <div className="flex flex-col gap-0.5" data-new-choices="">
        {apps.map((app) => (
          <AppRows key={app} app={app} line={newItemLine(app, place, everyApp)} onPick={onPick} />
        ))}
        {folder ? (
          <CreateRow
            data="folder"
            name={folder.label}
            line={newFolderLine(place)}
            tile={<FolderTile />}
            onClick={folder.onCreate}
          />
        ) : null}
        {onUpload ? (
          <CreateRow
            data="upload"
            name="Upload Files"
            line="Photos, PDFs or any other file"
            tile={<UploadTile />}
            onClick={onUpload}
          />
        ) : null}
      </div>
      <MenuGroupSeparator />
      <NewProjectItem />
    </>
  );
}

/** The New menu, open under `anchor` (a bottom sheet on a phone): the host's kind, or every app's where the list mixes
 *  them (createChoices), then `folder`, Upload Files to `uploadTo`, then New Project. Choosing closes it first. */
export function CreateMenu({
  anchor,
  label,
  onClose,
  onCreate,
  folder,
  uploadTo,
}: {
  anchor: HTMLElement | null;
  label: string;
  onClose: () => void;
  // The chosen app where New offers every app's; nothing in an app, which makes its own kind. `variant`: one of the
  // app's other ways to make it (APP_CREATE_VARIANTS).
  onCreate: (app?: App, variant?: string) => void;
  folder?: NewFolderChoice | null;
  /** Where Upload Files sends them; left out, the menu has no such row. */
  uploadTo?: Placement | null;
}) {
  const { app, createChoices } = useExplorer();
  const upload = useUpload(uploadTo);
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={label} create>
      <NewChoices
        apps={createChoices ?? [app]}
        onPick={(picked, variant) => {
          onClose();
          if (variant) onCreate(createChoices ? picked : undefined, variant);
          else if (createChoices) onCreate(picked);
          else onCreate();
        }}
        folder={
          folder
            ? {
                label: folder.label,
                onCreate: () => {
                  onClose();
                  folder.onCreate();
                },
              }
            : null
        }
        onUpload={
          upload &&
          (() => {
            // The picker first: it opens only from the press itself.
            upload();
            onClose();
          })
        }
      />
    </PortalMenu>
  );
}

/** New at `placement`: the chosen app's kind where New offered a choice, else the host's (called with the placement
 *  alone, as a one-press New always was). */
export function createAt(
  onCreate: (placement: Placement, app?: App, variant?: string) => void,
  placement: Placement,
): (app?: App, variant?: string) => void {
  return (app, variant) =>
    variant
      ? onCreate(placement, app, variant)
      : app
        ? onCreate(placement, app)
        : onCreate(placement);
}

/** A New button: it makes the host app's kind, or, where the list mixes every app (createChoices), opens the choice
 *  of app first. `label` is what it says for the host's kind alone ("New Plan"); with a choice it says "New". With
 *  `folder` (an empty folder's New Subfolder), it opens a menu of both, as the pane header's Create does. With
 *  `alwaysMenu` (every empty state's New, Work Tracker 1784) it is "New" with a chevron wherever it is, opening the
 *  same rows as the header's Create: the host's kind (every app's in no app), `folder`, then New Project. */
export function NewItemButton({
  label,
  onCreate,
  folder,
  uploadTo,
  className,
  iconOnlyOnPhone = false,
  icon,
  onPressed,
  alwaysMenu = false,
  busy = false,
  labelClassName,
}: {
  label: string;
  onCreate: (app?: App, variant?: string) => void;
  folder?: NewFolderChoice;
  /** Where the menu's Upload Files sends them. */
  uploadTo?: Placement | null;
  className: string;
  // The label folds to the icon on a phone; the button keeps its name.
  iconOnlyOnPhone?: boolean;
  icon: ReactNode;
  onPressed?: () => void;
  alwaysMenu?: boolean;
  // Working on the New it started (busy-buttons.md): it reads busy and ignores a press, keeping focus and its place.
  busy?: boolean;
  // The label's own classes where it is not folded for a phone (the editors' panel's `sr-only` on a sheet).
  labelClassName?: string;
}) {
  const { createChoices, app } = useExplorer();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  // An app with two ways to make its kind (livehuddle's Space and Meeting) always asks which.
  const menu = Boolean(alwaysMenu || createChoices || folder || APP_CREATE_VARIANTS[app]);
  const shown = menu ? 'New' : label;
  return (
    <>
      <button
        ref={setButton}
        type="button"
        aria-label={shown}
        {...(menu ? { 'aria-haspopup': 'menu' as const, 'aria-expanded': open } : {})}
        {...(busy ? { 'aria-busy': true, 'aria-disabled': true } : {})}
        onClick={() => {
          if (busy) return;
          onPressed?.();
          if (menu) setOpen((o) => !o);
          else onCreate();
        }}
        className={className}
      >
        {icon}
        <span className={iconOnlyOnPhone ? 'hidden sm:inline' : labelClassName}>{shown}</span>
        {menu ? <CaretDownIcon /> : null}
      </button>
      {open && menu ? (
        <CreateMenu
          anchor={button}
          label="New"
          onClose={() => setOpen(false)}
          onCreate={onCreate}
          folder={folder}
          uploadTo={uploadTo}
        />
      ) : null}
    </>
  );
}
