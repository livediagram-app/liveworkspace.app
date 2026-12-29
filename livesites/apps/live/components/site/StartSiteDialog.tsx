'use client';
// Start a Site (docs/specs/004-interface-design/site-editor.md; docs/specs/030-site/section-library.md "Site
// templates"): what an Editor sees on a tab with no site yet. A centred dialog under the dialog hero header
// (liveworkspace/docs/specs/004-index/dialog-hero-header.md), a full-height sheet on a phone, offering the ways in as
// cards: From a Template, whose gallery shows each template's home page live, Describe It (an Editor's AI: the words
// make the closest template, rewritten, in the theme that suits it; docs/specs/030-site/site-ai.md), From a livedesign
// Wireframe (one of the person's wireframe pages converted; site-ai.md "From a livedesign Wireframe") and Blank Site.
// Make the Site puts the chosen site on the tab as one undo step. Cancel makes the Blank Site, so a tab never stays a
// wireframe page with livedesign's palette.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  lucideCheck,
  lucideLayoutTemplate,
  lucidePlus,
  lucideSparkles,
} from '@liveworkspace/icons/lucide';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  Button,
  ButtonContent,
  HoverCard,
  NoMatches,
  buttonClassName,
  lucideGlyph,
} from '@livesites/ui';
import { SITE_AI_WORDS } from '@livesites/api-schema';
import { useAuthHrefs } from '@/components/chrome/auth-shared';
import { BrandMark } from '@liveworkspace/brand';
import { SITE_TEMPLATES, type SiteTemplate } from '@livesites/templates/site';
import { FilterSearchBox } from '@liveworkspace/workbench/components/primitives/FilterSearchBox';
import { CategoryChips } from '@liveworkspace/workbench/components/primitives/CategoryChips';
import { SITE_DESCRIBE_MAX, siteFromDescription } from '@livesites/templates/site/describe';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { closeStartForBlank } from '@/components/start/close-start-for-blank';
import { track } from '@/lib/telemetry';
import { useSite } from './useSite';
import type { Site } from '@livesites/design/site';
import { useDescribeSender } from './library/describe-client';
import { useDescribeSignIn } from './library/DescribeSignInGate';
import {
  START_TELEMETRY,
  itemNameAfterStart,
  makeStartSite,
  pageCount,
  siteNameFrom,
  type StartWay,
} from './start/start-site';
import { siteFromWireframe, type WireframeElement } from './start/wireframe-to-site';
import { WireframeStart, type WireframeChoice } from './start/WireframeStart';
import { connectedApi } from '@/lib/api/connected';
import { useConnectedOwner } from './connected/useConnectedReads';
import { startSiteHeroArt } from './start/StartSiteHeroArt';
import { ALL_TEMPLATES, templateChips, templateSections } from './start/template-filter';
// A live render of the template's own home page in its own colours, not light-canvas art: no re-lit tile.
import { SiteTemplatePreview } from './start/template-preview';

const TemplateIcon = lucideGlyph(lucideLayoutTemplate, 20);
const PlusIcon = lucideGlyph(lucidePlus, 20);
const SparklesIcon = lucideGlyph(lucideSparkles, 20);
const CheckIcon = lucideGlyph(lucideCheck, 14);
// The chosen card's tick centres its ink, not its box (docs/specs/004-interface-design/optical-alignment.md): Glyph
// sets the blank margin the drawing leaves as --glyph-ink-t / --glyph-ink-b, and the tick leaves more below than above,
// so the box alone sits its ink half a pixel high in its 20px circle.
const INK_CENTRED = {
  translate: '0 calc((var(--glyph-ink-b, 0px) - var(--glyph-ink-t, 0px)) / 2)',
} as const;

const TITLE_ID = 'start-site-title';

const CARD =
  'flex cursor-pointer flex-col gap-1.5 rounded-xl border bg-white p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-slate-900';
const CARD_ON =
  'border-brand-600 ring-4 ring-brand-100 dark:border-brand-500 dark:ring-brand-500/30';
const CARD_OFF =
  'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600';

export function StartSiteDialog() {
  const { replace: replaceSite, tabId } = useSite();
  const editor = useOptionalEditorContext();
  const siteName = editor?.siteName;
  // The site a start makes, and the item named after it while still untitled (itemNameAfterStart).
  const replace = (site: Site) => {
    replaceSite(site);
    const named = itemNameAfterStart(siteName, site);
    if (named) editor?.nameSite(named);
  };
  const phone = useIsMobileViewport();
  const [way, setWay] = useState<StartWay>('template');
  const [templateId, setTemplateId] = useState<string>(SITE_TEMPLATES[0]?.id ?? '');
  // The templates the list shows: Make the Site makes only one in view, never one a filter has hidden.
  const [shownIds, setShownIds] = useState<ReadonlySet<string>>(
    () => new Set(SITE_TEMPLATES.map((t) => t.id)),
  );
  const send = useDescribeSender('site');
  // A guest's Describe It opens the Sign In screen, the way left as it was (site-ai.md "A guest").
  const describeGate = useDescribeSignIn('Describe a Site');
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ownerId = useConnectedOwner();
  const { signInHref } = useAuthHrefs();
  const [wire, setWire] = useState<WireframeChoice>({ design: null, pageId: null });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  if (!tabId) return null;

  // Cancel makes the Blank Site (site-editor.md "The chrome"): a tab with no site is livedesign's wireframe page and
  // palette (shapes, arrows, stickers), which a website builder has no use for. The fork's own start is closed for the
  // tab too, so it never asks What Is This Page For? behind the site. Undo takes the Blank Site back to Start a Site.
  const close = () => {
    abort.current?.abort();
    closeStartForBlank(tabId, 'blank');
    replace(makeStartSite('blank', null, siteName));
  };
  const describe = async () => {
    const text = words.trim();
    if (!send || !text || busy) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    try {
      const reply = await send(text, controller.signal);
      replace(siteFromDescription(reply, templateId, { description: text }));
      track('Template', 'Used', START_TELEMETRY.describe);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error && e.message ? e.message : 'AI could not be reached.');
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  };
  const fromWireframe = async () => {
    const picked = wire.design;
    if (!ownerId || !picked || !wire.pageId || busy) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    try {
      const elements = (await connectedApi.wireframe(
        ownerId,
        picked.itemId,
        wire.pageId,
        controller.signal,
      )) as WireframeElement[];
      const name =
        siteNameFrom(siteName) === 'Untitled Site' ? picked.name : siteNameFrom(siteName);
      replace(siteFromWireframe(name, elements, { designId: picked.itemId, name: picked.name }));
      track('Template', 'Used', START_TELEMETRY.wireframe);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error && e.message ? e.message : "Couldn't read the wireframe.");
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  };
  const make = (chosenWay = way, chosenTemplate = templateId) => {
    if (chosenWay === 'describe') {
      void describe();
      return;
    }
    if (chosenWay === 'wireframe') {
      void fromWireframe();
      return;
    }
    replace(makeStartSite(chosenWay, chosenTemplate, siteName));
    track('Template', 'Used', START_TELEMETRY[chosenWay]);
  };

  return (
    <Dialog
      open
      onClose={close}
      titleId={TITLE_ID}
      size="3xl"
      phoneSheet="tall"
      initialFocus="container"
      // From a Template keeps one height while its list narrows, so the dialog doesn't jump as words are typed.
      className={`flex max-h-[min(860px,calc(100dvh-2rem))] flex-col ${way === 'template' && !phone ? 'h-[min(860px,calc(100dvh-2rem))]' : ''}`}
    >
      <HeroDialogHeader
        art={startSiteHeroArt}
        titleId={TITLE_ID}
        title="Start a Site"
        // A phone's header has room for one line, so it keeps the first sentence whole rather than cutting the second.
        subtitle={
          phone
            ? 'Begin from a whole site or from nothing.'
            : 'Begin from a whole site or from nothing. Every start works at phone, tablet and desktop.'
        }
        help={<HelpArticleLink article="templates" variant="header" />}
        onClose={close}
        underHandle={phone}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6" data-start-site="">
        {/* On a phone the four ways are a 2 by 2 grid of names, the chosen way's line under it (explained at the
            moment of choice), so the templates start on the first screen rather than under four tall cards. */}
        <div
          role="group"
          aria-label="Ways to Start a Site"
          className={`grid grid-cols-2 ${phone ? 'gap-2' : 'gap-3'}`}
        >
          <WayCard
            on={way === 'template'}
            icon={<TemplateIcon />}
            title="From a Template"
            compact={phone}
            line={wayLine('template', SITE_TEMPLATES.length)}
            onPick={() => setWay('template')}
          />
          {send ? (
            <WayCard
              on={way === 'describe'}
              icon={<SparklesIcon />}
              title="Describe It"
              compact={phone}
              line={wayLine('describe', SITE_TEMPLATES.length)}
              onPick={() => {
                if (!describeGate.ask()) setWay('describe');
              }}
            />
          ) : null}
          <WayCard
            on={way === 'wireframe'}
            icon={<BrandMark app="livedesign" className="size-5" />}
            title="From a livedesign Wireframe"
            compact={phone}
            line={wayLine('wireframe', SITE_TEMPLATES.length)}
            onPick={() => {
              setWay('wireframe');
              setError(null);
            }}
          />
          <WayCard
            on={way === 'blank'}
            icon={<PlusIcon />}
            title="Blank Site"
            compact={phone}
            line={wayLine('blank', SITE_TEMPLATES.length)}
            dashed
            onPick={() => setWay('blank')}
          />
        </div>

        {phone ? (
          <p data-way-line="" className="mt-2.5 px-1 text-sm text-slate-600 dark:text-slate-300">
            {wayLine(way, SITE_TEMPLATES.length)}
          </p>
        ) : null}

        {way === 'template' ? (
          <TemplatePicker
            phone={phone}
            chosen={templateId}
            onPick={setTemplateId}
            onMake={(id) => make('template', id)}
            onShown={setShownIds}
          />
        ) : way === 'describe' ? (
          <div className="mt-6">
            <label
              htmlFor="start-site-describe"
              className="mb-1.5 block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              What Is the Site For?
            </label>
            <textarea
              id="start-site-describe"
              value={words}
              rows={4}
              maxLength={SITE_DESCRIBE_MAX}
              disabled={busy}
              onChange={(e) => setWords(e.target.value)}
              placeholder="A neighbourhood bike repair shop in Leeds: services and prices, opening hours, and how to book."
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              The closest template is rewritten in your words, in the theme that suits it. Pictures
              stay as samples to replace.
            </p>
            {error === SITE_AI_WORDS.needsAccount ? (
              // The api's refusal, the backstop should a guest reach it before sign-in answered (site-ai.md "A
              // guest"): the words say why, and Sign In comes back to this site.
              <div
                role="alert"
                className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
              >
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  Describing with AI needs an account.
                </p>
                <a href={signInHref} className={buttonClassName({ size: 'xs' })}>
                  <ButtonContent>Sign In</ButtonContent>
                </a>
              </div>
            ) : error ? (
              <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
                {error}
              </p>
            ) : null}
          </div>
        ) : way === 'wireframe' ? (
          <>
            <WireframeStart ownerId={ownerId} value={wire} onChange={setWire} />
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
                {error}
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            Add sections from the bar along the top and choose a look from its Theme once it is
            made.
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 sm:px-6 dark:border-slate-800">
        <Button variant="secondary" size="md" onClick={close}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          disabled={
            busy ||
            (way === 'template' && (!templateId || !shownIds.has(templateId))) ||
            (way === 'describe' && !words.trim()) ||
            (way === 'wireframe' && (!ownerId || !wire.design || !wire.pageId))
          }
          onClick={() => make()}
        >
          {busy
            ? way === 'wireframe'
              ? 'Reading the Wireframe'
              : 'Writing the Site'
            : 'Make the Site'}
        </Button>
      </div>
    </Dialog>
  );
}

/** Each way's one line: under its name on a computer, under the grid for the chosen way on a phone. */
function wayLine(way: string, templates: number): string {
  if (way === 'describe')
    return 'Say what the site is for, and AI writes a first version to change.';
  if (way === 'wireframe') return 'Turn one of your wireframe pages into a first home page.';
  if (way === 'blank') return 'One empty page, a header and a footer, in the default theme.';
  return `${templates} whole sites, each with its own pages, words and look.`;
}

function WayCard({
  on,
  icon,
  title,
  line,
  dashed,
  compact = false,
  onPick,
}: {
  on: boolean;
  icon: React.ReactNode;
  title: string;
  line: string;
  dashed?: boolean;
  // A phone's: the name alone, its glyph over it; the line stays its accessible description.
  compact?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={`${CARD} ${compact ? 'min-h-[5.5rem] !p-3' : ''} ${on ? CARD_ON : CARD_OFF} ${dashed && !on ? 'border-dashed' : ''}`}
    >
      <span
        className={`flex text-brand-700 dark:text-brand-400 ${compact ? 'flex-col items-start gap-2' : 'items-center gap-2.5'}`}
      >
        {icon}
        <span
          className={`font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'text-sm leading-snug' : 'text-[15px]'}`}
        >
          {title}
        </span>
      </span>
      <span className={compact ? 'sr-only' : 'text-sm text-slate-600 dark:text-slate-300'}>
        {line}
      </span>
    </button>
  );
}

/** From a Template's list (site-templates.md "In Start a Site"): a search and a row of category chips (All first) over
 *  the grid of cards, in sections by category under All with nothing typed. */
function TemplatePicker({
  phone,
  chosen,
  onPick,
  onMake,
  onShown,
}: {
  phone: boolean;
  chosen: string;
  onPick: (id: string) => void;
  onMake: (id: string) => void;
  onShown: (ids: ReadonlySet<string>) => void;
}) {
  const [category, setCategory] = useState(ALL_TEMPLATES);
  const [query, setQuery] = useState('');
  const sections = useMemo(
    () => templateSections(SITE_TEMPLATES, category, query),
    [category, query],
  );
  const chips = useMemo(() => templateChips(SITE_TEMPLATES, query, category), [query, category]);
  useEffect(() => {
    onShown(new Set(sections.flatMap((s) => s.templates.map((t) => t.id))));
  }, [sections, onShown]);
  const grid = `grid ${phone ? 'grid-cols-2 gap-3' : 'grid-cols-2 gap-4 md:grid-cols-3'}`;
  return (
    <section aria-label="Templates" className="mt-6 flex flex-col gap-2.5">
      <FilterSearchBox
        query={query}
        onQuery={setQuery}
        chips={[]}
        onClear={() => setQuery('')}
        // A phone's box has room for the count alone; the examples would be cut mid-word.
        placeholder={
          phone
            ? `Search ${SITE_TEMPLATES.length} templates`
            : `Search ${SITE_TEMPLATES.length} templates, like bakery or wedding`
        }
        ariaLabel="Search templates"
      />
      <CategoryChips
        chips={chips}
        value={category}
        onChoose={setCategory}
        ariaLabel="Template categories"
        countLabel={(n) => `${n} ${n === 1 ? 'template' : 'templates'}`}
      />
      {sections.length === 0 ? (
        <NoMatches things="templates" query={query} onClear={() => setQuery('')} className="py-8" />
      ) : (
        <div key={`${category}|${query}`} className="mt-1 flex flex-col gap-5">
          {sections.map((s) => (
            <div key={s.id ?? 'results'} role="group" aria-label={s.label ?? 'Templates'}>
              {s.label ? (
                <h3 className="mb-2 flex items-baseline gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {s.label}
                  <span className="font-normal tabular-nums">{s.templates.length}</span>
                </h3>
              ) : null}
              <ul className={grid} aria-label={s.label ?? 'Templates'}>
                {s.templates.map((t) => (
                  <li key={t.id}>
                    <TemplateCard
                      template={t}
                      compact={phone}
                      on={t.id === chosen}
                      onPick={() => onPick(t.id)}
                      onMake={() => onMake(t.id)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function TemplateCard({
  template,
  compact = false,
  on,
  onPick,
  onMake,
}: {
  template: SiteTemplate;
  // A phone's two columns: the label alone under the name, the page count left to the accessible name.
  compact?: boolean;
  on: boolean;
  onPick: () => void;
  onMake: () => void;
}) {
  return (
    <HoverCard title={template.name} description={template.blurb} block>
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${template.name}, ${template.label}, ${pageCount(template)}`}
        onClick={onPick}
        onDoubleClick={onMake}
        data-start-template={template.id}
        className={`group flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-slate-900 ${on ? CARD_ON : CARD_OFF}`}
      >
        <span className="block w-full border-b border-slate-100 dark:border-slate-800">
          <SiteTemplatePreview template={template} />
        </span>
        <span className={`flex items-start gap-2 ${compact ? 'px-2.5 py-2' : 'px-3 py-2.5'}`}>
          <span className="min-w-0 flex-1">
            <span
              className={`block text-sm font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'line-clamp-2 leading-snug' : 'truncate'}`}
            >
              {template.name}
            </span>
            <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
              {compact ? template.label : `${template.label} · ${pageCount(template)}`}
            </span>
          </span>
          {on ? (
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white dark:bg-brand-500 dark:text-slate-950">
              <CheckIcon style={INK_CENTRED} />
            </span>
          ) : null}
        </span>
      </button>
    </HoverCard>
  );
}
