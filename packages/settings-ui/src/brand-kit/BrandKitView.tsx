'use client';

// A brand kit, read, edited and saved (liveworkspace/docs/specs/003-accounts/brand-kit.md "Where people edit it"): the
// editor beside a preview of a title slide in the kit's dark ground and an article in its light one, its changes a
// draft until Save Kit, every state drawn (loading, a failed read with Try Again, saving, a refusal in words). The team
// page's Brand tab and Settings › Brand Kit both draw it, each over its own source.
import { useEffect, useState } from 'react';
import { FONTS, googleFontsHref } from '@liveworkspace/model-core/fonts';
import {
  brandColourOf,
  brandKitLabel,
  brandLogoFor,
  emptyBrandKit,
  isEmptyBrandKit,
  type BrandKit,
  type BrandKitAnswer,
} from '@liveworkspace/settings/brand-kit';
import { BUTTON, ErrorNote } from '../account-panels/account-ui';
import { accountErrorMessage } from '../account-panels/errors';
import type { SettingsApiResult } from '../request';
import type { BrandKitSource } from './brand-kit-source';
import { BrandKitEditor } from './BrandKitEditor';
import type { LogoCodec, LogoPicture } from './fit-logo';

type Load =
  | { state: 'loading' }
  | { state: 'error'; error: string }
  | { state: 'ready'; answer: BrandKitAnswer };

const MESSAGES: Record<string, string> = {
  brand_kit_invalid: 'That kit couldn’t be read. Reload and try again.',
  brand_kit_too_large: 'The kit is too large to keep. Use smaller logos.',
};
const errorWords = (error: string) => MESSAGES[error] ?? accountErrorMessage(error);

const same = (a: BrandKit, b: BrandKit) => JSON.stringify(a) === JSON.stringify(b);

export function BrandKitView({
  source,
  team,
  codec,
  framed = true,
}: {
  source: BrandKitSource;
  // A team's kit: its name, and the line that says who edits it.
  team: { name: string } | null;
  codec?: LogoCodec<LogoPicture>;
  // Drawn in a card of its own (the team page); false where the host's own section is the card (Settings), so a
  // phone doesn't lose its width to two frames.
  framed?: boolean;
}) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [draft, setDraft] = useState<BrandKit | null>(null);
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  // Each Try Again reads again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void source.read().then((result) => {
      if (!live) return;
      if (result.ok) {
        setLoad({ state: 'ready', answer: result.data });
        setDraft(null);
      } else setLoad({ state: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [source, attempt]);

  if (load.state === 'loading')
    return (
      <div
        aria-busy
        data-brand-kit-loading=""
        className="h-64 animate-pulse rounded-2xl bg-slate-200/70 motion-reduce:animate-none dark:bg-slate-800/70"
      />
    );
  if (load.state === 'error')
    return (
      <ErrorNote
        error={load.error}
        action={{
          label: 'Try Again',
          onSelect: () => {
            setLoad({ state: 'loading' });
            setAttempt((n) => n + 1);
          },
        }}
      >
        {errorWords(load.error)}
      </ErrorNote>
    );

  const { answer } = load;
  const stored = answer.kit ?? emptyBrandKit();
  const kit = draft ?? stored;
  const dirty = draft !== null && !same(draft, stored);
  const readOnly = !answer.canEdit;

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setRefusal(null);
    const result: SettingsApiResult<BrandKitAnswer> = await source.save(
      isEmptyBrandKit(draft) ? null : draft,
    );
    setSaving(false);
    if (!result.ok) {
      setRefusal(errorWords(result.error));
      return;
    }
    setLoad({ state: 'ready', answer: result.data });
    setDraft(null);
    setSavedFlash(true);
  };

  return (
    // Laid out by its own width, not the window's: Settings' pane is narrower than the team page.
    <div className="@container" data-brand-kit-view={readOnly ? 'read-only' : 'edit'}>
      <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section
          aria-labelledby="brand-kit-title"
          className={`@container/kit flex min-w-0 flex-col gap-5 ${
            framed
              ? 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-800'
              : ''
          }`}
          data-brand-kit-framed={framed ? '' : undefined}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2
                id="brand-kit-title"
                className="m-0 text-lg font-semibold text-slate-900 dark:text-white"
              >
                Brand Kit
              </h2>
              <p className="m-0 text-sm text-slate-600 dark:text-slate-400">
                {team
                  ? 'Your team’s logos, colours and fonts. Any document can wear them from Style.'
                  : 'Your own logos, colours and fonts. Any of your documents can wear them from Style.'}
              </p>
            </div>
            {team ? (
              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                <span className="text-optical-line">Admins edit · everyone uses</span>
              </span>
            ) : null}
          </div>
          <BrandKitEditor
            kit={kit}
            readOnly={readOnly}
            team={team}
            onChange={(next) => {
              setDraft(next);
              setSavedFlash(false);
            }}
            {...(codec ? { codec } : {})}
          />
          {readOnly ? (
            <p className="m-0 text-xs text-slate-600 dark:text-slate-400">
              Only the team’s admins can change its kit.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
              <button
                type="button"
                className={BUTTON.primary}
                disabled={!dirty}
                aria-busy={saving || undefined}
                onClick={() => void save()}
              >
                {saving ? 'Saving…' : 'Save Kit'}
              </button>
              {dirty ? (
                <button type="button" className={BUTTON.secondary} onClick={() => setDraft(null)}>
                  Discard
                </button>
              ) : null}
              <span role="status" className="text-xs text-slate-600 dark:text-slate-400">
                {savedFlash && !dirty ? 'Saved' : dirty ? 'Unsaved changes' : ''}
              </span>
            </div>
          )}
          {refusal ? <ErrorNote>{refusal}</ErrorNote> : null}
        </section>
        <BrandKitPreview kit={kit} teamName={team?.name ?? null} />
      </div>
    </div>
  );
}

/** A title slide in the kit's dark ground and an article in its light one, in its faces and colours. */
export function BrandKitPreview({ kit, teamName }: { kit: BrandKit; teamName: string | null }) {
  const heading = FONTS.find((f) => f.id === kit.fonts.heading);
  const body = FONTS.find((f) => f.id === kit.fonts.body);
  const primary = brandColourOf(kit, 'primary')?.hex ?? kit.colours[0]?.hex ?? '#334155';
  const accent = brandColourOf(kit, 'accent')?.hex ?? primary;
  const light = brandColourOf(kit, 'light')?.hex ?? '#ffffff';
  const dark = brandColourOf(kit, 'dark')?.hex ?? '#0f172a';
  const darkLogo = brandLogoFor(kit, true);
  const lightLogo = brandLogoFor(kit, false);
  const name = brandKitLabel(kit, teamName);
  return (
    <aside aria-label="Preview" className="flex min-w-0 flex-col gap-3" data-brand-kit-preview="">
      {/* The kit's two faces, from the same catalogue the documents load them from. In place, not hoisted with a
          precedence: a hoisted stylesheet holds the whole view back until it loads. */}
      <link rel="stylesheet" href={googleFontsHref([kit.fonts.heading, kit.fonts.body])} />
      <h3 className="m-0 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Preview
      </h3>
      <div
        className="flex aspect-[16/9] flex-col justify-between rounded-xl p-4 shadow-sm ring-1 ring-black/5"
        style={{ backgroundColor: dark, color: light }}
      >
        <div className="flex h-6 items-center">
          {darkLogo ? (
            <img src={darkLogo} alt="" className="max-h-6 max-w-[45%] object-contain" />
          ) : null}
        </div>
        <div>
          <div className="text-lg font-bold leading-tight" style={{ fontFamily: heading?.stack }}>
            <bdi>{name}</bdi>
          </div>
          <div className="mt-1 text-[11px] opacity-80" style={{ fontFamily: body?.stack }}>
            A title slide in the kit’s dark colours
          </div>
        </div>
        <div className="h-1 w-12 rounded-full" style={{ backgroundColor: accent }} />
      </div>
      <div
        className="flex flex-col gap-1.5 rounded-xl p-4 shadow-sm ring-1 ring-black/5"
        style={{ backgroundColor: light, color: dark }}
      >
        {lightLogo ? (
          <img src={lightLogo} alt="" className="mb-1 max-h-5 max-w-[40%] object-contain" />
        ) : null}
        <div className="text-base font-bold" style={{ fontFamily: heading?.stack, color: primary }}>
          Onboarding Guide
        </div>
        <p className="m-0 text-xs leading-relaxed" style={{ fontFamily: body?.stack }}>
          An article in the kit’s light colours: {heading?.label ?? 'its heading face'} headings
          over {body?.label ?? 'its body face'}, links in{' '}
          <span style={{ color: accent }}>its accent</span>.
        </p>
      </div>
      {kit.colours.length > 0 ? (
        <div className="flex h-3 overflow-hidden rounded-full ring-1 ring-black/5" aria-hidden>
          {kit.colours.map((c, i) => (
            <span key={i} className="flex-1" style={{ backgroundColor: c.hex }} />
          ))}
        </div>
      ) : null}
    </aside>
  );
}
