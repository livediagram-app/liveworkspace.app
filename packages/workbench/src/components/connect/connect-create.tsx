'use client';

// The Connect File wizard's steps (liveworkspace/docs/specs/004-index/connected-tabs.md "The Connect File wizard", Work
// Tracker 1814; owner, 2026-12-15, Direction A): two doors, a picture gallery of every app's kinds, a light name and
// template step, and the making checklist. ConnectFileDialog holds which step shows and what has been chosen; these
// only draw a step and say what was pressed. Painted from the Connect list's ink (`--cp-*`, ConnectPicker), so the
// wizard and the list it leads to are one surface. Each kind's picture is the shared work-art miniature in its app's
// ramp (`.lw-work-art`, @liveworkspace/explorer/work-art.css, in every editor's globals).
import { intoView } from '../../lib/into-view';
import { useId, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { BRAND_APPS, BrandMark, type BrandStep } from '@liveworkspace/brand';
import { isListedApp } from '@liveworkspace/sites';
import {
  BESIDE_KIND_IDS,
  BESIDE_KINDS,
  type App,
  type BesideKind,
  type BesideKindId,
  type Level,
} from '@liveworkspace/index-client';
import { lucideGlyph, Spinner, SwitchRow, useMediaQuery } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import {
  lucideAppWindow,
  lucideCheck,
  lucideChevronDown,
  lucideChevronRight,
  lucideFile,
  lucideFolder,
  lucideInfo,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import {
  MiniArticle,
  MiniBoard,
  MiniFlowchart,
  MiniInfographic,
  MiniLogo,
  MiniSlide,
  MiniWebsite,
  fitBox,
  type WorkBox,
} from '@liveworkspace/ui/work-art';
import {
  CONNECT_DOOR_LINE,
  EXPLAINER_HEADING,
  connectingPoints,
  createDoorLine,
  kindAccessibleName,
  linkNote,
  makingSteps,
  placeLine,
  suggestedHeading,
  suggestionLine,
  tabOptionsSummary,
} from './connect-create-words';
import { appName, bothWaysLine, connectRoleLine } from './connect-words';
import { ConnectRolePicker } from './ConnectRolePicker';

const CheckGlyph = lucideGlyph(lucideCheck, 12);
const ChevronGlyph = lucideGlyph(lucideChevronRight, 16);
const ChevronDownGlyph = lucideGlyph(lucideChevronDown, 14);
const InfoGlyph = lucideGlyph(lucideInfo, 18);
const FolderGlyph = lucideGlyph(lucideFolder, 16);
const POINT_GLYPHS = {
  tab: lucideGlyph(lucideAppWindow, 18),
  role: lucideGlyph(lucideUsers, 18),
  own: lucideGlyph(lucideFile, 18),
} as const;

// The picture's frame, in SVG units: the paper sits in the box, on a wash of the app's palest tint (as Home's hero).
const VIEW = { w: 160, h: 100 } as const;
const BOX: WorkBox = { x: 16, y: 12, w: 128, h: 76 };

const DRAW: Readonly<Record<BesideKindId, (box: WorkBox) => ReactNode>> = {
  'slide-deck': (b) => <MiniSlide {...b} />,
  article: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
  infographic: (b) => <MiniInfographic {...b} />,
  diagram: (b) => <MiniFlowchart {...b} />,
  plan: (b) => <MiniBoard {...b} header={false} />,
  design: (b) => <MiniLogo {...b} />,
  knowledgebase: (b) => <MiniArticle {...fitBox(b, 0.78)} />,
  site: (b) => <MiniWebsite {...b} />,
};

// The app's ramp as the picture's own variables, which `.lw-work-art` maps onto `--color-brand-*` (and turns for dark).
const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const rampVars = new Map<App, CSSProperties>();
function rampOf(app: App): CSSProperties {
  let vars = rampVars.get(app);
  if (!vars) {
    const ramp = BRAND_APPS[app].ramp;
    vars = Object.fromEntries(STEPS.map((s) => [`--wk-${s}`, ramp[s]])) as CSSProperties;
    rampVars.set(app, vars);
  }
  return vars;
}

/** A kind's picture: its miniature in its app's colours, filling the width it is given. Decoration only. */
export function KindArt({
  kind,
  className = '',
  slice = false,
}: {
  kind: BesideKind;
  className?: string;
  // Fill a box of another shape, cropping the wash's edges rather than leaving bands.
  slice?: boolean;
}) {
  return (
    <svg
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      preserveAspectRatio={slice ? 'xMidYMid slice' : undefined}
      aria-hidden="true"
      focusable="false"
      data-kind-art={kind.id}
      style={rampOf(kind.app)}
      className={`lw-work-art block w-full ${slice ? 'h-full' : 'h-auto'} ${className}`}
    >
      <rect width={VIEW.w} height={VIEW.h} className="fill-brand-50" />
      {DRAW[kind.id](BOX)}
    </svg>
  );
}

/** The app a kind is made in: its logo and its name, in the list's muted ink. */
function AppLine({ app }: { app: App }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-[var(--cp-muted)]">
      <BrandMark app={app} className="size-3.5 shrink-0" />
      <span className="truncate">{appName(app)}</span>
    </span>
  );
}

/** Arrow keys move focus through `[data-wizard-choice]` buttons inside the element, in reading order, wrapping. */
export function moveChoiceFocus(event: KeyboardEvent<HTMLElement>): HTMLElement | null {
  const step =
    event.key === 'ArrowRight' || event.key === 'ArrowDown'
      ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
        ? -1
        : 0;
  if (step === 0) return null;
  const choices = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-wizard-choice]')];
  if (choices.length === 0) return null;
  // From the choice the key was pressed on (focus is there when a person presses it).
  const from = (event.target as HTMLElement).closest<HTMLElement>('[data-wizard-choice]');
  const at = from ? choices.indexOf(from) : -1;
  const next = choices[(at + step + choices.length) % choices.length]!;
  event.preventDefault();
  next.focus();
  return next;
}

const DOOR =
  'group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border bg-[var(--cp-card)] text-left text-[var(--cp-text)] outline-none transition-[border-color,box-shadow] duration-micro ease-out focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--cp-card)] motion-reduce:transition-none';
const DOOR_ON = 'border-[var(--cp-accent)] shadow-[0_0_0_1px_var(--cp-accent)]';
const DOOR_OFF =
  'border-[var(--cp-border)] hover:border-[color-mix(in_srgb,var(--cp-muted)_45%,transparent)]';

/** Step 1: Create Something New (the default, focused first) or Connect an Existing File. A press goes on at once. */
export function DoorsStep({
  hostKind,
  suggested,
  chosen,
  onChoose,
  onCreate,
  onConnect,
}: {
  hostKind: string;
  suggested: BesideKind;
  chosen: 'create' | 'connect';
  // Focus moved to a door: Continue goes through it.
  onChoose: (door: 'create' | 'connect') => void;
  onCreate: () => void;
  onConnect: () => void;
}) {
  const createTitleId = useId();
  const createLineId = useId();
  const connectTitleId = useId();
  const connectLineId = useId();
  // The two others behind the suggestion: the first kinds of the gallery that are of other apps.
  const behind = BESIDE_KIND_IDS.map((id) => BESIDE_KINDS[id])
    // An app held in this build's environment (HIDDEN_PLACES) is not offered.
    .filter((k) => k.app !== suggested.app && isListedApp(k.app, 'elsewhere'))
    .slice(0, 2);
  return (
    <>
      <div
        role="group"
        aria-label="Choose what to do"
        onKeyDown={moveChoiceFocus}
        className="grid gap-3.5 sm:grid-cols-2"
      >
        <button
          type="button"
          data-wizard-choice=""
          data-wizard-door="create"
          // The first choice takes focus as the dialog opens (the focus trap keeps it).
          autoFocus
          aria-labelledby={createTitleId}
          aria-describedby={createLineId}
          onFocus={() => onChoose('create')}
          onClick={onCreate}
          className={`${DOOR} ${chosen === 'create' ? DOOR_ON : DOOR_OFF}`}
        >
          <span
            aria-hidden="true"
            className="relative block h-[7.5rem] overflow-hidden bg-[var(--cp-surface)] sm:h-[10.5rem]"
          >
            <span className="absolute top-[24%] left-[7%] w-[38%] -rotate-[8deg] overflow-hidden rounded-lg shadow-[0_6px_16px_rgba(15,23,42,0.12)] transition-transform duration-micro ease-out group-hover:-rotate-[11deg] motion-reduce:transition-none">
              <KindArt kind={behind[0]!} />
            </span>
            <span className="absolute top-[24%] right-[7%] w-[38%] rotate-[8deg] overflow-hidden rounded-lg shadow-[0_6px_16px_rgba(15,23,42,0.12)] transition-transform duration-micro ease-out group-hover:rotate-[11deg] motion-reduce:transition-none">
              <KindArt kind={behind[1]!} />
            </span>
            <span className="absolute top-[12%] left-[27%] w-[46%] overflow-hidden rounded-[10px] shadow-[0_10px_24px_rgba(15,23,42,0.18)] transition-transform duration-micro ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none">
              <KindArt kind={suggested} />
            </span>
          </span>
          <span className="flex flex-col gap-1.5 px-4 pt-3.5 pb-4">
            <span id={createTitleId} className="text-[16px] font-bold">
              Create Something New
            </span>
            <span id={createLineId} className="text-[13px] leading-[1.45] text-[var(--cp-muted)]">
              {createDoorLine(hostKind)}
            </span>
            <span className="mt-1 flex items-center gap-1.5 self-start rounded-full bg-[var(--cp-column)] py-0.5 pr-2.5 pl-1.5 text-[12px] font-semibold">
              <BrandMark app={suggested.app} className="size-3.5" />
              <span className="text-optical-line">Suggested: {suggested.label}</span>
            </span>
          </span>
        </button>
        <button
          type="button"
          data-wizard-choice=""
          data-wizard-door="connect"
          aria-labelledby={connectTitleId}
          aria-describedby={connectLineId}
          onFocus={() => onChoose('connect')}
          onClick={onConnect}
          className={`${DOOR} ${chosen === 'connect' ? DOOR_ON : DOOR_OFF}`}
        >
          {/* Recent files, drawn: three rows of other apps' files, no names (the list itself reads Recent later). */}
          <span
            aria-hidden="true"
            className="flex h-[7.5rem] flex-col justify-center gap-2 bg-[var(--cp-surface)] px-5 sm:h-[10.5rem]"
          >
            {(['livediagram', 'livedesign', 'liveknowledge'] as const).map((app, i) => (
              <span
                key={app}
                className="flex items-center gap-2.5 rounded-[10px] border border-[var(--cp-border)] bg-[var(--cp-card)] px-2.5 py-1.5"
              >
                <BrandMark app={app} className="size-4 shrink-0" />
                <span
                  className="h-2 rounded-full bg-[var(--cp-column)]"
                  style={{ width: `${68 - i * 14}%` }}
                />
              </span>
            ))}
          </span>
          <span className="flex flex-col gap-1.5 px-4 pt-3.5 pb-4">
            <span id={connectTitleId} className="text-[16px] font-bold">
              Connect an Existing File
            </span>
            <span id={connectLineId} className="text-[13px] leading-[1.45] text-[var(--cp-muted)]">
              {CONNECT_DOOR_LINE}
            </span>
          </span>
        </button>
      </div>
      <ConnectExplainer hostKind={hostKind} />
    </>
  );
}

// Where the doors step folds its explainer (spec "The Connect File wizard", Work Tracker 1840). The wizard's body is
// min(38rem, 80vh, the window less 8.5rem), so the three points fit whole only once it stands at its full 38rem (a
// window 760px tall); below that, and on a phone (the doors stacked), they fold to chips; under 620px, or on a phone
// under 840px (its tall sheet's body then shorter than the stacked doors and the chips), only the doors fit.
export const EXPLAINER_FOLD_QUERY = '(max-width: 639px), (max-height: 759px)';
export const EXPLAINER_HIDE_QUERY =
  '(max-height: 619px), (max-width: 639px) and (max-height: 839px)';

export type ExplainerFit = 'full' | 'chips' | 'none';

export const explainerFit = (fold: boolean, hide: boolean): ExplainerFit =>
  hide ? 'none' : fold ? 'chips' : 'full';

// The icon tile: the hero header's title mark in small, its wash and line, the glyph in its accent.
const POINT_TILE =
  'flex shrink-0 items-center justify-center bg-[var(--hero-wash)] text-[var(--hero-accent)] shadow-[inset_0_0_0_1px_var(--hero-line)]';

/**
 * The doors step's What connecting does: three points under the doors, words and pictures only. Outside the doors'
 * group and with nothing focusable, so the arrows and Tab still move only between the doors. Folds to chips where
 * the step has no spare room, and goes where it has none.
 */
export function ConnectExplainer({ hostKind }: { hostKind: string }) {
  const headingId = useId();
  const fit = explainerFit(
    useMediaQuery(EXPLAINER_FOLD_QUERY),
    useMediaQuery(EXPLAINER_HIDE_QUERY),
  );
  if (fit === 'none') return null;
  const points = connectingPoints(hostKind);
  const chips = fit === 'chips';
  return (
    <section
      aria-labelledby={headingId}
      data-connect-explainer={fit}
      style={HERO_TOKEN_STYLE}
      className={`[color-scheme:light] dark:[color-scheme:dark] ${
        chips ? 'mt-4 max-sm:mt-3' : 'mt-[18px] border-t border-[var(--cp-border)] pt-4'
      }`}
    >
      <h3 id={headingId} className={chips ? 'sr-only' : `mb-3 ${HEADING}`}>
        {EXPLAINER_HEADING}
      </h3>
      <ul className={chips ? 'flex flex-wrap gap-2' : 'grid grid-cols-3 gap-4'}>
        {points.map(({ id, title, line }) => {
          const Glyph = POINT_GLYPHS[id];
          return chips ? (
            <li
              key={id}
              data-connect-point={id}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--cp-column)] pr-2.5 pl-1 text-[12.5px] font-medium whitespace-nowrap"
            >
              <span aria-hidden="true" className={`size-[22px] rounded-lg ${POINT_TILE}`}>
                <Glyph size={13} />
              </span>
              <span className="text-optical-line">
                {title}
                <span className="sr-only">{`: ${line}`}</span>
              </span>
            </li>
          ) : (
            <li key={id} data-connect-point={id} className="flex min-w-0 flex-col">
              <span aria-hidden="true" className={`size-9 rounded-[11px] ${POINT_TILE}`}>
                <Glyph />
              </span>
              <span className="mt-2 text-[13.5px] font-semibold">{title}</span>
              <span className="mt-0.5 text-[12.5px] leading-[17px] text-[var(--cp-muted)]">
                {line}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const HEADING = 'text-[11px] font-semibold uppercase tracking-wider text-[var(--cp-muted)]';
const TILE =
  'group flex min-w-0 cursor-pointer overflow-hidden border border-[var(--cp-border)] bg-[var(--cp-card)] text-left text-[var(--cp-text)] outline-none transition-[border-color,box-shadow] duration-micro ease-out hover:border-[color-mix(in_srgb,var(--cp-muted)_45%,transparent)] hover:shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_20px_-12px_rgba(15,23,42,0.22)] focus-visible:border-[var(--cp-accent)] focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)] active:shadow-none motion-reduce:transition-none';

/** Step 2: the suggestion, wide, then every other kind in a grid. A press picks it; the arrows move through them. */
export function GalleryStep({
  hostKind,
  suggested,
  onFocusKind,
  onPick,
}: {
  hostKind: string;
  suggested: BesideKind;
  // Focus moved to a kind: Continue picks it.
  onFocusKind: (kind: BesideKind) => void;
  onPick: (kind: BesideKind) => void;
}) {
  const suggestedId = useId();
  const everyId = useId();
  const suggestionLineId = useId();
  const others = BESIDE_KIND_IDS.filter((id) => id !== suggested.id)
    .map((id) => BESIDE_KINDS[id])
    .filter((k) => isListedApp(k.app, 'elsewhere'));
  return (
    <div onKeyDown={moveChoiceFocus} className="flex flex-col gap-4">
      <section aria-labelledby={suggestedId} className="flex flex-col gap-1.5">
        <h3 id={suggestedId} className={HEADING}>
          {suggestedHeading(hostKind)}
        </h3>
        <button
          type="button"
          data-wizard-choice=""
          data-wizard-kind={suggested.id}
          autoFocus
          aria-label={kindAccessibleName(suggested)}
          aria-describedby={suggestionLineId}
          onFocus={() => onFocusKind(suggested)}
          onClick={() => onPick(suggested)}
          className={`${TILE} flex-row items-center gap-4 rounded-2xl p-2.5`}
        >
          <span className="w-28 shrink-0 overflow-hidden rounded-[10px] sm:w-36">
            <KindArt kind={suggested} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[15px] font-bold">{suggested.label}</span>
            <AppLine app={suggested.app} />
            <span
              id={suggestionLineId}
              className="mt-0.5 text-[13px] leading-[1.4] text-[var(--cp-muted)]"
            >
              {suggestionLine(suggested, hostKind)}
            </span>
          </span>
          <span className="shrink-0 text-[var(--cp-muted)] transition-colors duration-micro group-hover:text-[var(--cp-text)] motion-reduce:transition-none">
            <ChevronGlyph />
          </span>
        </button>
      </section>
      <section aria-labelledby={everyId} className="flex flex-col gap-1.5">
        <h3 id={everyId} className={HEADING}>
          Every App
        </h3>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {others.map((kind) => (
            <li key={kind.id} className="flex">
              <KindTile kind={kind} onFocusKind={onFocusKind} onPick={onPick} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** One kind in the grid: its picture, name, app and hint; read as "Slide Deck, livedocuments", then its hint. */
function KindTile({
  kind,
  onFocusKind,
  onPick,
}: {
  kind: BesideKind;
  onFocusKind: (kind: BesideKind) => void;
  onPick: (kind: BesideKind) => void;
}) {
  const hintId = useId();
  return (
    <button
      type="button"
      data-wizard-choice=""
      data-wizard-kind={kind.id}
      aria-label={kindAccessibleName(kind)}
      aria-describedby={hintId}
      onFocus={() => onFocusKind(kind)}
      onClick={() => onPick(kind)}
      className={`${TILE} w-full flex-col rounded-xl`}
    >
      <span className="block h-16 overflow-hidden">
        <KindArt kind={kind} slice />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-2.5 pt-2 pb-2.5">
        <span className="text-[14px] font-bold">{kind.label}</span>
        <AppLine app={kind.app} />
        <span id={hintId} className="truncate text-[12px] text-[var(--cp-muted)]">
          {kind.hint}
        </span>
      </span>
    </button>
  );
}

/** Step 3: the name (prefilled, focused, selected), the template, where it lands, and the tab's role and both ways. */
export function NameStep({
  formId,
  kind,
  hostKind,
  hostTitle,
  hostManaged,
  name,
  onName,
  template,
  onTemplate,
  level,
  onLevel,
  both,
  onBoth,
  optionsOpen,
  onOptionsOpen,
  error,
  onSubmit,
}: {
  formId: string;
  kind: BesideKind;
  hostKind: string;
  hostTitle: string | undefined;
  hostManaged: boolean;
  name: string;
  onName: (name: string) => void;
  template: string;
  onTemplate: (id: string) => void;
  level: Level;
  onLevel: (level: Level) => void;
  both: boolean;
  onBoth: (both: boolean) => void;
  optionsOpen: boolean;
  onOptionsOpen: (open: boolean) => void;
  error: string | null;
  onSubmit: () => void;
}) {
  const nameId = useId();
  const templatesId = useId();
  const optionsId = useId();
  const roleLineId = useId();
  const bothLineId = useId();
  const note = hostManaged ? null : linkNote(kind, hostTitle);
  // The template radios: one tab stop, the arrows move and choose (WAI-ARIA radio group).
  const onTemplateKey = (event: KeyboardEvent<HTMLElement>) => {
    const next = moveChoiceFocus(event);
    if (next?.dataset.wizardTemplate) onTemplate(next.dataset.wizardTemplate);
  };
  return (
    <form
      id={formId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-3.5"
    >
      {note ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl bg-[var(--cp-column)] px-3 py-2.5 text-[13px] leading-[1.45]"
        >
          <span className="mt-px shrink-0 text-[var(--cp-accent)]">
            <InfoGlyph />
          </span>
          <span className="flex flex-col gap-0.5">
            <b className="font-semibold">{note.title}</b>
            <span className="text-[var(--cp-muted)]">{note.line}</span>
          </span>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className={HEADING}>
          Name
        </label>
        <input
          id={nameId}
          value={name}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onName(e.target.value)}
          maxLength={500}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          className="h-10 rounded-[10px] border border-[var(--cp-border)] bg-[var(--cp-card)] px-3 text-[16px] text-[var(--cp-text)] outline-none transition-[border-color,box-shadow] duration-micro focus:border-[var(--cp-accent)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--cp-accent)_22%,transparent)] motion-reduce:transition-none sm:text-[15px]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span id={templatesId} className={HEADING}>
          Start From
        </span>
        <div
          role="radiogroup"
          aria-labelledby={templatesId}
          onKeyDown={onTemplateKey}
          className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        >
          {kind.templates.map((t) => {
            const on = t.id === template;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                data-wizard-choice=""
                data-wizard-template={t.id}
                onClick={() => onTemplate(t.id)}
                className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-left text-[13px] outline-none transition-[border-color,background-color] duration-micro focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)] motion-reduce:transition-none ${
                  on
                    ? 'border-[var(--cp-accent)] bg-[color-mix(in_srgb,var(--cp-accent)_8%,var(--cp-card))] font-semibold'
                    : 'border-[var(--cp-border)] bg-[var(--cp-card)] font-medium hover:bg-[var(--cp-hover)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    on
                      ? 'border-[var(--cp-accent)] bg-[var(--cp-accent)] text-[var(--cp-on-accent)]'
                      : 'border-[var(--cp-border)]'
                  }`}
                >
                  {on ? <CheckGlyph /> : null}
                </span>
                <span className="min-w-0 truncate">{t.title}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="m-0 flex items-center gap-2 text-[13px] text-[var(--cp-muted)]">
        <FolderGlyph />
        <span>{placeLine(hostManaged, hostTitle)}</span>
      </p>
      <div className="flex flex-col rounded-[10px] border border-[var(--cp-border)] bg-[var(--cp-surface)]">
        <button
          type="button"
          aria-expanded={optionsOpen}
          aria-controls={optionsId}
          onClick={() => onOptionsOpen(!optionsOpen)}
          className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] outline-none hover:bg-[var(--cp-hover)] focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)]"
        >
          <span className="font-semibold">Tab Options</span>
          <span className="text-[var(--cp-muted)]">{tabOptionsSummary(level, both)}</span>
          <span
            className={`ml-auto text-[var(--cp-muted)] transition-transform duration-micro motion-reduce:transition-none ${optionsOpen ? 'rotate-180' : ''}`}
          >
            <ChevronDownGlyph />
          </span>
        </button>
        {optionsOpen ? (
          <div id={optionsId} className="grid gap-3 px-3 pt-1 pb-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className={HEADING}>Role</span>
              <ConnectRolePicker level={level} onChange={onLevel} describedBy={roleLineId} />
              <p id={roleLineId} className="sr-only">
                {connectRoleLine(level, hostKind)}
              </p>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className={HEADING}>Both Ways</span>
              <SwitchRow
                checked={both && hostManaged}
                onChange={onBoth}
                disabled={!hostManaged}
                aria-describedby={bothLineId}
                onColor="var(--cp-accent)"
                className="min-h-9 rounded-[10px] border border-[var(--cp-border)] bg-[var(--cp-card)] px-3 py-1.5 text-[13px] font-medium hover:bg-[var(--cp-hover)] disabled:hover:bg-[var(--cp-card)]"
              >
                Connect both files
              </SwitchRow>
              <p id={bothLineId} className="sr-only">
                {bothWaysLine(hostKind, hostManaged)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
      {error ? (
        <div ref={intoView}>
          <Callout tone="error" size="md" role="alert">
            {error}
          </Callout>
        </div>
      ) : null}
    </form>
  );
}

/** Step 4: the kind's picture over the three lines, each ticking as it happens. */
export function MakingStep({
  kind,
  name,
  stage,
}: {
  kind: BesideKind;
  name: string;
  // How many of the three lines are done.
  stage: 0 | 1 | 2 | 3;
}) {
  const lines = makingSteps(kind, name);
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-6 py-2"
    >
      <span className="relative block w-[17rem] overflow-hidden rounded-[14px] shadow-[0_14px_36px_rgba(15,23,42,0.18)] sm:w-80">
        <KindArt kind={kind} />
        <span className="absolute inset-x-0 bottom-0 h-1 bg-[var(--cp-column)]">
          <span
            className="block h-full bg-[var(--cp-accent)] transition-[width] duration-long ease-out motion-reduce:transition-none"
            style={{ width: `${20 + stage * 26}%` }}
          />
        </span>
      </span>
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-[14px]">
        {lines.map((line, i) => {
          const done = i < stage;
          const now = i === stage;
          return (
            <li
              key={line}
              className={`flex items-center gap-2.5 ${now ? 'font-semibold' : ''} ${!done && !now ? 'text-[var(--cp-muted)]' : ''}`}
            >
              <span
                aria-hidden="true"
                className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
                  done
                    ? 'bg-[var(--cp-accent)] text-[var(--cp-on-accent)]'
                    : now
                      ? 'text-[var(--cp-accent)]'
                      : 'border-2 border-[var(--cp-border)]'
                }`}
              >
                {done ? <CheckGlyph /> : now ? <Spinner size={16} /> : null}
              </span>
              <span>
                {line}
                <span className="sr-only">{done ? ', done' : now ? ', in progress' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
