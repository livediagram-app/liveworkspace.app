'use client';

// The Sync and Sign In screens (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md): the one screen every
// app shows when something needs the open item synced, or the person signed in (Thomas, 2026-12-18: one Sync screen
// and one Sign In screen everywhere, split advert). A brand panel (the glyph, what asked, the title, one line) beside
// what syncing or signing in gives, the main button, Not Now and a small note. Split on a desktop; stacked on a phone,
// and inside Tools (a dialog drawn there, or a tool view drawing it itself), where Tools' band has the way back.
// Every word is the workbench's gate copy (lib/tool-gate-copy.ts).
import { useState, type ReactNode } from 'react';
import { lucideCheck, lucideCircleHelp, lucideLock, lucideMail } from '@liveworkspace/icons/lucide';
import {
  ButtonContent,
  DialogCloseButton,
  Tooltip,
  buttonClassName,
  holdDialogSlot,
  lucideGlyph,
  useDialogInline,
} from '@liveworkspace/ui';
import { useToast } from '@liveworkspace/ui/toast';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { useAuthHrefs } from '../chrome/auth-routes';
import {
  gateCopy,
  inSentence,
  syncedToast,
  type GateBenefit,
  type GateKind,
} from '../../lib/tool-gate-copy';

const CheckGlyph = /* @__PURE__ */ lucideGlyph(lucideCheck, 14);
const HelpGlyph = /* @__PURE__ */ lucideGlyph(lucideCircleHelp, 18);
const LockGlyph = /* @__PURE__ */ lucideGlyph(lucideLock, 13);
const MailGlyph = /* @__PURE__ */ lucideGlyph(lucideMail, 13);

// The help-centre article each kind links (the same path in every app's help).
const HELP: Record<GateKind, { href: string; label: string }> = {
  sync: { href: '/help/privacy-and-security/offline-mode/', label: 'Help: Offline Mode' },
  sign_in: { href: '/help/getting-started/guest-vs-account/', label: 'Help: Guest or Account' },
};

export type GateScreenProps = {
  kind: GateKind;
  app: AppName;
  /** What asked, as its name reads: "Share This Canvas", "Draw with AI". */
  tool: string;
  /** The app's own list, where one of the shared benefits does not apply to it. */
  benefits?: readonly GateBenefit[];
  /** Not Now (and the close): closes the screen. Absent, no Not Now (a tool view, where Tools' band backs out). */
  onClose?: () => void;
  /** 'stacked': the narrow form at every width (a tool view drawing it itself). By default split from `sm`, stacked
   *  on a phone and inside Tools. */
  layout?: 'auto' | 'stacked';
  /** Under the buttons: what still works without it (History's Version History). */
  after?: ReactNode;
  /** The title's id, for the dialog's aria-labelledby. */
  titleId?: string;
  /** A `data-*` hook on the main button, for an app's tests (`data-ask-sign-in`). */
  marker?: string;
  // Sign In: where the button goes; this page by default (useAuthHrefs).
  signInHref?: string | undefined;
  // Sync: the app's sync of the open item, whether it may start (the reader known), the failure in the app's words,
  // and what to do once synced (the host usually swaps the screen for the tool by itself).
  onSync?: () => Promise<void>;
  ready?: boolean;
  describeFailure?: (error: unknown) => string;
  onSynced?: () => void;
  /** Told while the sync runs, so a dialog around it holds its ways out. */
  onBusyChange?: (busy: boolean) => void;
  /** In a phone sheet: the brand panel runs up under the grab handle. */
  underHandle?: boolean;
};

// The 44px circle wells, as the shared close's (DialogCloseButton): on white, or in white on the brand panel.
const WELL = {
  light:
    'bg-slate-900/[0.055] text-slate-700 hover:bg-slate-900/10 active:bg-slate-900/15 dark:bg-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.14] dark:active:bg-white/20',
  dark: 'bg-white/10 text-white hover:bg-white/20 active:bg-white/25',
} as const;

/** Help and the close, side by side at the screen's top right. */
function HelpAndClose({
  kind,
  tone,
  onClose,
}: {
  kind: GateKind;
  tone: keyof typeof WELL;
  onClose: () => void;
}) {
  const help = HELP[kind];
  return (
    <div data-gate-controls="" className="flex shrink-0 items-center gap-1.5">
      <Tooltip label={help.label}>
        <a
          href={help.href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={help.label}
          data-gate-help={kind}
          className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none ${WELL[tone]}`}
        >
          <HelpGlyph aria-hidden />
        </a>
      </Tooltip>
      <DialogCloseButton onClick={onClose} tone={tone} />
    </div>
  );
}

// The glyph in the brand panel's tile, animated (motion-safe only; Reduce Motion shows the finished glyph): Sync's
// arrow rises out of the cloud, again and again; Sign In's padlock shuts once as the screen opens.
function GateGlyph({ kind }: { kind: GateKind }) {
  const common = {
    width: 26,
    height: 26,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };
  if (kind === 'sync')
    return (
      <svg {...common} data-gate-glyph="sync">
        <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        <g className="motion-safe:animate-gate-upload">
          <path d="M12 16.5V11" />
          <path d="m9.5 13.5 2.5-2.5 2.5 2.5" />
        </g>
      </svg>
    );
  return (
    <svg {...common} data-gate-glyph="sign_in">
      <circle cx="10" cy="7.5" r="3.75" />
      <path d="M3.5 20.5V19a4.75 4.75 0 0 1 4.75-4.75H12" />
      <g className="motion-safe:animate-gate-lock-settle">
        <rect x="14.5" y="16" width="7" height="5.5" rx="1.25" />
        <path
          className="motion-safe:animate-gate-shackle"
          d="M16.25 16v-1.75a1.75 1.75 0 0 1 3.5 0V16"
        />
      </g>
    </svg>
  );
}

// Faint concentric circles in the brand panel's bottom right corner.
function Rings() {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 280 280"
      className="pointer-events-none absolute -bottom-24 -right-24 -z-10 size-[280px] text-white opacity-[0.18]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      {[36, 66, 96, 126].map((r) => (
        <circle key={r} cx="140" cy="140" r={r} />
      ))}
    </svg>
  );
}

export function GateScreen({
  kind,
  app,
  tool,
  benefits,
  onClose,
  layout = 'auto',
  after = null,
  titleId,
  marker,
  signInHref,
  onSync,
  ready = true,
  describeFailure,
  onSynced,
  onBusyChange,
  underHandle = false,
}: GateScreenProps) {
  const inline = useDialogInline();
  const stacked = inline || layout === 'stacked';
  // A dialog of its own wears Help and the close; inside Tools, Tools' band has the way back.
  const controls = !inline && !!onClose;
  const ai = useAiEnabled();
  const copy = gateCopy(kind, app, ai);
  const list = benefits ?? copy.benefits;
  const auth = useAuthHrefs();
  const toast = useToast();
  const [busy, setBusyState] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const setBusy = (next: boolean) => {
    setBusyState(next);
    onBusyChange?.(next);
  };

  const sync = async () => {
    if (!onSync || !ready || busy) return;
    setBusy(true);
    setFailure(null);
    // Inside Tools, the tool it goes on to opens in the screen's place there (holdDialogSlot).
    const undo = holdDialogSlot();
    try {
      await onSync();
      // The item is on the server now: whoever opened the screen swaps it for what asked. The button stays busy until
      // it does, so it never flashes back.
      toast.success(syncedToast(app));
      onSynced?.();
    } catch (error) {
      undo();
      setBusy(false);
      setFailure(
        describeFailure
          ? describeFailure(error)
          : `Couldn't sync this ${inSentence(APP_ITEMS[app].noun)}. Try again.`,
      );
    }
  };

  const hook = marker ? { [marker]: '' } : {};
  const main =
    kind === 'sync' ? (
      <button
        type="button"
        onClick={() => void sync()}
        // Keeps the keyboard while it syncs (busy-buttons.md): reads as busy, ignores a press.
        disabled={!ready}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        data-gate-main="sync"
        {...hook}
        className={buttonClassName({
          variant: 'primary',
          size: 'md',
          className: 'h-12 w-full !rounded-xl text-[15px] font-semibold shadow-sm',
        })}
      >
        <ButtonContent>{busy ? copy.busy : copy.cta}</ButtonContent>
      </button>
    ) : (
      <a
        href={signInHref ?? auth.signInHref}
        data-gate-main="sign_in"
        {...hook}
        className={buttonClassName({
          variant: 'primary',
          size: 'md',
          className: 'h-12 w-full !rounded-xl text-[15px] font-semibold shadow-sm',
        })}
      >
        <ButtonContent>{copy.cta}</ButtonContent>
      </a>
    );

  return (
    <div
      data-gate-screen={kind}
      className={`flex min-h-0 flex-1 flex-col ${stacked ? 'gap-1' : 'sm:flex-row'}`}
    >
      {/* The brand panel: white type on the brand blue, a step darker in dark mode. */}
      <div
        data-gate-panel=""
        className={`relative isolate flex shrink-0 flex-col overflow-hidden bg-brand-700 text-white dark:bg-brand-800 ${
          stacked
            ? 'mx-3 mt-1 rounded-[18px] px-5 pb-6 pt-5'
            : `px-6 pb-7 pt-6 sm:w-[300px] sm:px-8 sm:pb-9 sm:pt-9 ${
                underHandle ? 'max-sm:-mt-8 max-sm:pt-10' : ''
              }`
        }`}
      >
        <Rings />
        <div className="flex items-start justify-between gap-3">
          <span
            aria-hidden
            className="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] border border-white/25 bg-white/[0.14]"
          >
            <GateGlyph kind={kind} />
          </span>
          {/* On a phone, Help and the close sit on the panel, in white. */}
          {controls && !stacked && onClose ? (
            <div className="sm:hidden">
              <HelpAndClose kind={kind} tone="dark" onClose={onClose} />
            </div>
          ) : null}
        </div>
        <p className="mt-5 text-[12.5px] leading-snug text-brand-100">
          <strong className="font-semibold text-white">{tool}</strong> {copy.asked}
        </p>
        <h2
          id={titleId}
          className={`mt-2 font-bold leading-tight tracking-tight text-white ${
            stacked ? 'text-[24px]' : 'text-[26px] sm:text-[30px]'
          }`}
        >
          {copy.title}
        </h2>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-brand-100">{copy.lead}</p>
      </div>

      {/* What you get, then the buttons. */}
      <div
        className={`flex min-w-0 flex-1 flex-col bg-white dark:bg-slate-900 ${
          stacked ? 'px-4 pb-4 pt-4' : 'px-6 pb-6 pt-5 sm:px-8 sm:pb-7 sm:pt-6'
        }`}
      >
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
            What You Get
          </p>
          {controls && !stacked && onClose ? (
            <div className="hidden sm:block">
              <HelpAndClose kind={kind} tone="light" onClose={onClose} />
            </div>
          ) : null}
        </div>
        <ul className="mt-3 flex flex-col gap-4" data-gate-benefits="">
          {list.map((benefit) => (
            <li key={benefit.title} className="flex gap-3">
              <span
                aria-hidden
                className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
              >
                <CheckGlyph />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-[14.5px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {benefit.title}
                </p>
                <p className="text-[13px] leading-snug text-slate-600 dark:text-slate-400">
                  {benefit.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2.5 pt-7">
          {main}
          {failure ? (
            <p role="alert" className="text-center text-xs text-red-600 dark:text-red-400">
              {failure}
            </p>
          ) : null}
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              data-gate-not-now=""
              className={buttonClassName({
                variant: 'secondary',
                size: 'md',
                className: 'h-12 w-full !rounded-xl text-[15px]',
              })}
            >
              <ButtonContent>Not Now</ButtonContent>
            </button>
          ) : null}
          {after ? <div className="flex justify-center">{after}</div> : null}
          {/* One line at every width the screen is drawn (Thomas, 2026-12-18): the words are kept short for it. */}
          <p className="mt-1.5 flex items-center justify-center gap-1.5 whitespace-nowrap text-[12px] text-slate-500 dark:text-slate-400">
            {kind === 'sync' ? <LockGlyph aria-hidden /> : <MailGlyph aria-hidden />}
            {copy.footnote}
          </p>
        </div>
      </div>
    </div>
  );
}
