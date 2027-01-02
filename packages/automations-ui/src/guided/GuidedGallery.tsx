'use client';

// The gallery that suggests (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests"): a few
// templates for this item first, then every group, with the groups down the left (chips that slide on a phone), a
// search over what each does, and what isn't set up said at a card's foot. Cards stay open to read whatever the item's
// limit; what may be turned on is the window's to say.

import { useDeferredValue, useId, useMemo, useState, type ReactNode } from 'react';
import { Button, SparkleIcon, lucideGlyph, useMediaQuery } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { CategoryRail } from '@liveworkspace/ui/category-rail';
import { SearchInput } from '@liveworkspace/ui/search-input';
import { lucideLayoutGrid, lucidePlug, lucideStar } from '@liveworkspace/icons/lucide';
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useAutomationsKit, useAutomationsOffer } from '../kit-context';
import { cannotYet, findTemplates, searchable } from './template-search';
import { TemplatePicture } from './TemplatePicture';
import type { GuidedTemplate, PictureStep } from './types';
import { missingNeed, type Setup } from './use-setup';

const PlugIcon = lucideGlyph(lucidePlug, 12);
const HereIcon = lucideGlyph(lucideStar, 15);
const AllIcon = lucideGlyph(lucideLayoutGrid, 15);

const HERE = '*here';
const ALL = '*all';

const CHIP =
  'inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none';
const CHIP_ON =
  'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900';
const CHIP_OFF =
  'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600';
const HEADING = 'text-[15px] font-semibold text-slate-900 dark:text-slate-50';
const QUIET = 'text-[13px] text-pretty text-slate-600 dark:text-slate-300';

/** A card: the picture, the name, the sentence, and what it still needs. */
export function TemplateCard({
  template,
  picture,
  tone,
  needs,
  onPick,
}: {
  template: GuidedTemplate;
  picture: readonly PictureStep[];
  tone: Parameters<typeof TemplatePicture>[0]['tone'];
  /** "Needs Slack", or null. */
  needs: string | null;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-template={template.id}
      onClick={onPick}
      className="flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left outline-none transition duration-micro hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-[0_12px_28px_-14px_rgba(15,23,42,0.35)] focus-visible:ring-2 focus-visible:ring-brand-500 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500"
    >
      <TemplatePicture steps={picture} tone={tone} />
      <span className="flex flex-1 flex-col gap-1 px-4 pb-4 pt-3">
        <span className="text-[14px] font-semibold text-pretty text-slate-900 dark:text-slate-50">
          {template.name}
        </span>
        <span className="text-[12.5px] leading-[18px] text-pretty text-slate-600 dark:text-slate-300">
          {template.description}
        </span>
        {needs ? (
          <span
            data-template-needs=""
            className="mt-auto inline-flex items-center gap-1 self-start rounded-md bg-amber-50 px-1.5 py-1 text-[11px] font-semibold leading-none text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
          >
            <PlugIcon aria-hidden />
            <span className="text-optical-centre">{needs}</span>
          </span>
        ) : null}
      </span>
    </button>
  );
}

const Cards = ({ label, children }: { label: string; children: ReactNode }) => (
  <ul
    aria-label={label}
    className="lvd-cascade grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
  >
    {children}
  </ul>
);

export function GuidedGallery({
  onPick,
  onDescribe,
  onAll,
  on,
  setup,
  timeZone,
  outline,
  full,
  short = false,
}: {
  onPick: (id: string) => void;
  /** Describe a Rule with these words in it; absent while AI is off. */
  onDescribe?: ((words: string) => void) | undefined;
  /** See every template, where only the first are shown (`short`). */
  onAll?: (() => void) | undefined;
  /** The templates the item's rules do already. */
  on: ReadonlySet<string>;
  setup: Setup;
  timeZone: string;
  outline: unknown;
  /** Why no rule may be added, or null. */
  full?: string | null;
  /** The suggestions alone: an item with no rules yet. */
  short?: boolean;
}) {
  const kit = useAutomationsKit();
  const { templates } = kit;
  const guided = templates.guided!;
  const hidden = useAutomationsOffer().hiddenTemplateCategories;
  const ai = useAiEnabled();
  const headingId = useId();
  const phone = !useMediaQuery('(min-width: 640px)');
  const [query, setQuery] = useState('');
  const asked = useDeferredValue(query.trim());
  const [place, setPlace] = useState<string>(HERE);

  const listed = useMemo(
    () =>
      (templates.list as readonly GuidedTemplate[]).filter(
        (t) => !hidden?.has(t.category) && (ai || !t.ai),
      ),
    [templates.list, hidden, ai],
  );
  const byId = useMemo(() => new Map(listed.map((t) => [t.id, t])), [listed]);
  // Each card's picture, and what it is found by, from its own rule.
  const pictures = useMemo(
    () =>
      new Map(
        listed.map((t) => [
          t.id,
          guided.picture(templates.build(t.id, outline, timeZone)!.body as ItemRuleBody),
        ]),
      ),
    [listed, guided, templates, outline, timeZone],
  );
  const groups = templates.categories
    .map((c) => ({ ...c, templates: listed.filter((t) => t.category === c.id) }))
    .filter((c) => c.templates.length > 0);
  const index = useMemo(() => {
    const names = new Map(templates.categories.map((c) => [c.id, c.name]));
    return listed.map((t) =>
      searchable(t.id, [
        t.name,
        t.description,
        names.get(t.category) ?? '',
        ...pictures.get(t.id)!.map((s) => s.label),
        ...(t.words ?? []),
      ]),
    );
  }, [listed, pictures, templates.categories]);
  const first = guided.useSuggested({ on, offered: (id) => byId.has(id) });
  const suggested = first.ids.flatMap((id) => byId.get(id) ?? []);

  const card = (t: GuidedTemplate) => {
    const missing = missingNeed(setup, t.needs);
    return (
      <li key={t.id} className="flex">
        <TemplateCard
          template={t}
          picture={pictures.get(t.id)!}
          tone={guided.groups[t.category]?.tone ?? 'violet'}
          needs={missing && setup.needs[missing]!.view.badge}
          onPick={() => onPick(t.id)}
        />
      </li>
    );
  };
  const here = suggested.length > 0 && (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 id={headingId} className={HEADING}>
          {first.heading}
        </h3>
        <p className={QUIET}>
          {first.line}
          {short ? '' : ` All ${listed.length} are ${phone ? 'above' : 'on the left'}.`}
        </p>
      </div>
      <Cards label={first.heading}>{suggested.map(card)}</Cards>
    </section>
  );
  if (short)
    return (
      <div data-templates="" data-guided-gallery="" className="flex flex-col gap-4">
        {here}
        {onAll ? (
          <Button variant="secondary" size="sm" className="self-start" onClick={onAll}>
            {`See All ${listed.length} Templates`}
          </Button>
        ) : null}
      </div>
    );

  const group = (c: (typeof groups)[number]) => (
    <section key={c.id} aria-labelledby={`${headingId}-${c.id}`} className="flex flex-col gap-3">
      <h3 id={`${headingId}-${c.id}`} className={HEADING}>
        {c.name}
      </h3>
      <Cards label={c.name}>{c.templates.map(card)}</Cards>
    </section>
  );
  const nav = [
    ...(suggested.length > 0
      ? [{ id: HERE, label: guided.here, count: suggested.length, Icon: HereIcon }]
      : []),
    ...groups.map((c) => ({
      id: c.id,
      label: c.name,
      count: c.templates.length,
      Icon: guided.groups[c.id]?.glyph ?? AllIcon,
    })),
    { id: ALL, label: 'All', count: listed.length, Icon: AllIcon },
  ];
  // A group that went (AI turned off, its last template with it) falls back to the first view.
  const at = nav.some((n) => n.id === place) ? place : nav[0]!.id;
  const found = asked ? findTemplates(index, asked) : null;
  const clear = () => setQuery('');

  const results = found ? (
    found.length > 0 ? (
      <section className="flex flex-col gap-3">
        <h3 role="status" className={HEADING}>{`${found.length} for “${asked}”`}</h3>
        <Cards label={`Templates for ${asked}`}>{found.map((id) => card(byId.get(id)!))}</Cards>
      </section>
    ) : (
      <div
        data-templates-none=""
        className="flex flex-col items-center gap-3 px-4 py-10 text-center animate-fade-in"
      >
        <h3 role="status" className={`${HEADING} break-words`}>{`No Template for “${asked}”`}</h3>
        <p className={`${QUIET} max-w-md`}>
          {[
            cannotYet(asked, guided.search.cannot),
            onDescribe
              ? 'Say what you’d like in your own words, and we’ll build the closest rule.'
              : 'Try another word.',
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {onDescribe ? (
            <Button size="sm" onClick={() => onDescribe(query.trim())}>
              <SparkleIcon size={14} aria-hidden />
              Describe a Rule
            </Button>
          ) : null}
          <Button size="sm" variant={onDescribe ? 'secondary' : 'primary'} onClick={clear}>
            Clear Search
          </Button>
        </div>
        <div className="mt-3 flex flex-col items-center gap-2">
          <p className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
            People also look for
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {guided.search.also.map((word) => (
              <Button key={word} size="xs" variant="secondary" onClick={() => setQuery(word)}>
                {word}
              </Button>
            ))}
          </div>
        </div>
      </div>
    )
  ) : null;

  return (
    <div data-templates="" data-guided-gallery="" className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-3 max-sm:px-4 dark:border-slate-800">
        <SearchInput
          size="lg"
          value={query}
          onChange={setQuery}
          placeholder={guided.search.placeholder}
          ariaLabel="Find a template"
          clearAriaLabel="Clear Search"
          clearDescription="Show every template again."
        />
        {phone && !asked ? (
          <div
            role="group"
            aria-label="Template groups"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {nav.map(({ id, label, count, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={at === id}
                onClick={() => setPlace(id)}
                className={`${CHIP} ${at === id ? CHIP_ON : CHIP_OFF}`}
              >
                <Icon aria-hidden />
                <span className="text-optical-line">{`${label} ${count}`}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1">
        {phone ? null : (
          <CategoryRail
            categories={nav.map(({ id, label, count, Icon }) => ({
              id,
              label,
              count,
              icon: <Icon aria-hidden />,
            }))}
            value={at}
            onChoose={setPlace}
            ariaLabel="Template groups"
            disabled={!!asked}
            className="w-52 shrink-0 overflow-y-auto border-r border-slate-100 p-3 dark:border-slate-800"
          />
        )}
        <div
          key={asked ? 'found' : at}
          className="flex min-w-0 flex-1 flex-col gap-7 overflow-y-auto px-6 py-5 max-sm:px-4"
        >
          {full ? (
            <Callout tone="warning" size="md" role="status">
              {full}
            </Callout>
          ) : null}
          {results ?? (
            <>
              {at === HERE ? here : null}
              {groups.filter((c) => at === HERE || at === ALL || at === c.id).map(group)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
