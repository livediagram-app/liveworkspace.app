'use client';
// The timed changes' window, with the page in it (docs/specs/040-publishing/timed-changes.md "Closed for the
// Holidays", "Picking a part"). One window for both: a closure, with its notice and what else changes while it is up,
// and one part changed between two dates. The page shows what is being set as it is typed; a part is picked by
// pressing it there, or from a list. It writes an ordinary rule, or changes the one it wrote before.
import { useId, useMemo, useState, useEffect, useRef } from 'react';
import { Button, DateInput, TextArea, TextInput, useMediaQuery } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { lucideGlyph } from '@livesites/ui';
import { lucidePlus, lucideTrash2 } from '@liveworkspace/icons/lucide';
import { addDays, localDay } from '@liveworkspace/automations';
import { Callout } from '@liveworkspace/ui/callout';
import { PanelField, PanelSelect } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import {
  QUARTER_HOURS,
  TimeZoneNote,
} from '@liveworkspace/automations-ui/step-panels/ScheduledPanel';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { readerClock } from '@liveworkspace/automations-ui/run-words';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import {
  CHANGE_PART,
  closedWords,
  formProblem,
  HOLIDAY_NAME,
  partsOfStep,
  siteZone,
  timedFormOf,
  timedRule,
  wrongNextYear,
  type ChangePart,
  type DateTime,
  type TimedForm,
} from '@livesites/design/automations';
import type { ItemPart } from '@liveworkspace/automations/item';
import {
  hoursPart,
  isCollectionRoute,
  NOTICE_LINK_WORDS_MAX,
  NOTICE_WORDS_MAX,
  pickableParts,
  pickPart,
  readWords,
  type PartPick,
  type PickedPart,
  type Site,
} from '@livesites/design/site';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { usePublishStatus } from '../publish/usePublishStatus';
import { ShortcutSwitch } from '../shortcuts/ShortcutCard';
import type { ShortcutRules } from '../shortcuts/use-shortcut-rules';
import { LinkField } from '../site/design/LinkField';
import { useSiteEditor } from '../site/site-editor-store';
import { HINT, LABEL, PartFields } from './PartFields';
import { PickPage } from './PickPage';
import { changePartHeroArt, holidaysHeroArt } from './TimedHeroArt';

/** A part as a step names it. */
export type Picked = {
  section: string;
  node: string;
  name: string;
  field: PickedPart['fields'][number];
};

const PlusIcon = lucideGlyph(lucidePlus, 15);
const RemoveIcon = lucideGlyph(lucideTrash2, 15);

/** A form to start from: a week off and two weeks long, its words written from its dates. */
export function freshForm(kind: 'holidays' | 'part', today: string): TimedForm {
  const from = { on: addDays(today, 7), at: '09:00' };
  const until = { on: addDays(today, 21), at: '09:00' };
  return {
    from,
    until,
    yearly: kind === 'holidays',
    notice: kind === 'holidays' ? { words: closedWords(from, until) } : null,
    parts: [],
  };
}

/** What only goes live, said with what stays behind: the promise every one of these windows makes. */
export const onlyThis = (edits: number): string =>
  edits > 0
    ? `Only this goes live. Your ${edits === 1 ? 'unpublished edit stays' : `${edits} unpublished edits stay`} with you until you press Publish.`
    : 'Only this goes live. Nothing else on your site changes.';

export const runsLine = (yearly: boolean): string =>
  `Uses 2 automation runs${yearly ? ' a year' : ''}, both taken when it goes up, so it always comes down.`;

type Props = {
  kind: 'holidays' | 'part';
  site: Site;
  shortcut: ShortcutRules;
  /** The rule it changes, by its id. */
  ruleId?: string | undefined;
  start?: Partial<TimedForm> | undefined;
  onClose: () => void;
};

export function TimedWindow({ kind, site, shortcut, ruleId, start, onClose }: Props) {
  const titleId = useId();
  const wordsId = useId();
  const now = useMinuteClock();
  const held = shortcut.rules.find((r) => r.id === ruleId) ?? null;
  const timeZone = held?.timeZone ?? siteZone(shortcut.rules, localZone());
  const [form, setForm] = useState<TimedForm>(
    () => (held && timedFormOf(held)) ?? { ...freshForm(kind, localDay(now, timeZone)), ...start },
  );
  // The words follow the dates until someone types their own.
  const [typed, setTyped] = useState(held !== null || start?.notice !== undefined);
  const [picking, setPicking] = useState(kind === 'part' && form.parts.length === 0);
  const [refused, setRefused] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const wasPicking = useRef(picking);
  useEffect(() => {
    const ended = wasPicking.current && !picking;
    wasPicking.current = picking;
    // In the page's frame the keys are the page's own: the panel takes them back, with what was picked.
    if (ended && document.activeElement?.tagName === 'IFRAME') panel.current?.focus();
  }, [picking]);
  const current = useSiteEditor((s) => s.pageId);
  const pages = useMemo(() => site.pages.filter((p) => !isCollectionRoute(p.route)), [site]);
  const [pageId, setPageId] = useState(
    () => pages.find((p) => p.id === current)?.id ?? pages[0]?.id ?? '',
  );
  const phone = !useMediaQuery('(min-width: 640px)');
  const edits = usePublishStatus()?.changes ?? 0;
  const hours = useMemo(() => hoursPart(site), [site]);
  const problem = formProblem(form, timeZone, now);
  const wrong = form.yearly && form.notice ? wrongNextYear(form.notice.words) : null;
  const shown = useMemo(
    () =>
      [
        ...(form.notice?.words.trim() ? [{ kind: 'show_notice', ...form.notice } as ItemPart] : []),
        ...(form.parts as unknown as ItemPart[]),
      ].flatMap((s) => partsOfStep(s, (w) => w)),
    [form],
  );
  const change = (patch: Partial<TimedForm>) => {
    setForm((was) => {
      const next = { ...was, ...patch };
      if (!typed && next.notice && (patch.from || patch.until))
        next.notice = { ...next.notice, words: closedWords(next.from, next.until) };
      return next;
    });
  };
  const partOf = (p: PickedPart): ChangePart => ({
    kind: CHANGE_PART,
    section: p.sectionId,
    node: p.nodeId,
    name: p.name,
    ...(p.fields.includes('text') ? { text: kind === 'holidays' ? 'Closed' : '' } : {}),
    ...(p.fields.includes('picture') ? { picture: { src: '', alt: '' } } : {}),
  });
  const take = (pick: PartPick) => {
    if (!pick.ok) return setRefused(pick.why);
    setRefused(null);
    setPicking(false);
    const { part } = pick;
    setForm((was) => {
      if (was.parts.some((p) => p.node === part.nodeId && p.section === part.sectionId)) return was;
      const one = partOf(part);
      if (one.text === '') one.text = wordsNow(site, one);
      return { ...was, parts: kind === 'part' ? [one] : [...was.parts, one] };
    });
  };
  const complete = form.parts.every((p) => !p.picture || p.picture.src !== '');
  const set = () => {
    setTried(true);
    if (problem || !complete || shortcut.busy) return;
    const notice = form.notice && { ...form.notice, words: form.notice.words.trim() };
    const name =
      held?.name ??
      (kind === 'holidays'
        ? HOLIDAY_NAME
        : `Change ${form.parts[0]?.name?.split(' · ').at(-1) ?? 'Part of a Page'}`);
    const body = timedRule(
      name,
      { ...form, notice },
      { timeZone, rules: shortcut.rules.filter((r) => r.id !== held?.id) },
    );
    void shortcut.set(held, body).then((ok) => ok && onClose());
  };
  const say = tried || problem?.at === 'until' ? problem : null;
  const title = kind === 'holidays' ? HOLIDAY_NAME : 'Change Part of a Page';
  const fields = (
    <div className="flex flex-col gap-5">
      {kind === 'part' && !form.parts.length ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-600">
          <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
            Nothing Picked Yet
          </p>
          <p className={HINT}>
            Press any words, picture or button on the page. Go to another page on the left to pick
            there.
          </p>
          <PickFromList site={site} pageId={pageId} onPick={(p) => take({ ok: true, part: p })} />
        </div>
      ) : null}
      {kind === 'part' && form.parts[0] ? (
        <PartBlock
          site={site}
          part={form.parts[0]}
          onChange={(next) => change({ parts: [next] })}
          onPick={() => setPicking(true)}
        />
      ) : null}
      {kind === 'holidays' || form.parts.length ? (
        <div className="flex flex-col gap-3">
          <WhenFields label="Goes Up" value={form.from} onChange={(from) => change({ from })} />
          <WhenFields
            label="Comes Down"
            value={form.until}
            invalid={say?.at === 'until'}
            onChange={(until) => change({ until })}
          />
          {say?.at === 'until' ? <Problem words={say.words} /> : null}
          {timeZone === localZone() ? null : <TimeZoneNote timeZone={timeZone} />}
        </div>
      ) : null}
      {form.notice ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={wordsId} className={LABEL}>
            What It Says
          </label>
          <TextArea
            id={wordsId}
            rows={3}
            maxLength={NOTICE_WORDS_MAX}
            value={form.notice.words}
            aria-invalid={say?.at === 'words' || undefined}
            onChange={(e) => {
              setTyped(true);
              setForm((was) => ({ ...was, notice: { ...was.notice, words: e.target.value } }));
            }}
          />
          <p className={`${HINT} text-right tabular-nums`}>
            {form.notice.words.length} of {NOTICE_WORDS_MAX}
          </p>
          {say?.at === 'words' ? <Problem words={say.words} /> : null}
          {wrong ? (
            <Callout tone="warning">{`This says “${wrong}”. That will be wrong next year.`}</Callout>
          ) : null}
          <NoticeLink
            site={site}
            link={form.notice.link}
            onChange={(link) =>
              setForm((was) => ({
                ...was,
                notice: { words: was.notice!.words, ...(link ? { link } : {}) },
              }))
            }
          />
        </div>
      ) : null}
      {kind === 'holidays' ? (
        <AlsoChange
          site={site}
          parts={form.parts}
          hours={hours}
          onParts={(parts) => change({ parts })}
          onPick={() => {
            setRefused(null);
            setPicking(true);
          }}
          onHours={(p) =>
            change({ parts: [...form.parts, { ...partOf(p), text: 'Closed for the holidays' }] })
          }
        />
      ) : null}
      {kind === 'holidays' || form.parts.length ? (
        <ShortcutSwitch
          label="Every Year"
          hint="We email you a week before, to check the words."
          checked={form.yearly}
          onChange={(yearly) => change({ yearly })}
        />
      ) : null}
      {tried && !complete ? <Problem words="Choose the picture that shows in its place." /> : null}
    </div>
  );
  return (
    <Dialog
      open
      modal
      size="3xl"
      phoneSheet={false}
      titleId={titleId}
      // Escape stops picking first; the close button closes whatever is under way.
      beforeClose={() => {
        if (!picking) return true;
        setPicking(false);
        return false;
      }}
      onClose={onClose}
      className="h-[min(46rem,calc(100dvh-2rem))] max-h-none overflow-hidden"
    >
      <HeroDialogHeader
        art={kind === 'holidays' ? holidaysHeroArt : changePartHeroArt}
        titleId={titleId}
        title={title}
        subtitle={
          // A phone's header holds two short lines beside the close, so it says the short form there.
          <>
            <span className="sm:hidden">
              {kind === 'holidays'
                ? 'A notice goes up and comes down on your dates.'
                : 'It changes, then goes back, on your dates.'}
            </span>
            <span className="max-sm:hidden">
              {kind === 'holidays'
                ? 'A notice goes up on one date and comes down on another. Your page goes back to how it was.'
                : 'It changes on one date and goes back on another. Your page is as you left it.'}
            </span>
          </>
        }
        help={<HelpArticleLink article="timedChanges" variant="header" />}
        onClose={onClose}
      />
      <div className="flex min-h-0 flex-1 max-sm:flex-col">
        <div
          className={`flex min-w-0 flex-col border-slate-200 sm:flex-1 sm:border-r dark:border-slate-800 ${picking ? 'max-sm:min-h-0 max-sm:flex-1' : 'max-sm:h-[32dvh] max-sm:shrink-0 max-sm:border-b'}`}
        >
          <PageBar
            pages={pages}
            pageId={pageId}
            onPage={setPageId}
            picking={picking}
            onCancel={() => setPicking(false)}
          />
          <div className="min-h-0 flex-1 bg-slate-100 dark:bg-slate-950">
            <PickPage
              site={site}
              pageId={pageId}
              parts={shown}
              picking={picking}
              onPick={take}
              onStop={() => setPicking(false)}
              label={`${pages.find((p) => p.id === pageId)?.title ?? 'Page'}, as it will look`}
            />
          </div>
          <p
            role="status"
            className="shrink-0 border-t border-slate-200 px-4 py-2 text-xs text-pretty text-slate-700 dark:border-slate-800 dark:text-slate-200"
          >
            {refused ?? onlyThis(edits)}
          </p>
        </div>
        <div
          ref={panel}
          tabIndex={-1}
          className={`min-h-0 overflow-y-auto overscroll-contain p-5 outline-none sm:w-[22rem] sm:shrink-0 ${picking && phone ? 'hidden' : 'max-sm:flex-1'}`}
        >
          {fields}
        </div>
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
        <p className={`${HINT} mr-auto min-w-0 basis-56 grow`}>
          {shortcut.error ? (
            <span role="alert" className="text-red-700 dark:text-red-300">
              {shortcut.error}
            </span>
          ) : (
            runsLine(form.yearly)
          )}
        </p>
        {held ? (
          <Button
            size="md"
            variant="secondary"
            onClick={() => {
              onClose();
              shortcut.openRule(held);
            }}
          >
            Open in Builder
          </Button>
        ) : null}
        <Button size="md" busy={shortcut.busy === 'set'} disabled={!!problem} onClick={set}>
          {held ? 'Save' : 'Turn On'}
        </Button>
      </footer>
    </Dialog>
  );
}

// The whole of the words, never the name they are picked by, which is cut short.
const wordsNow = (site: Site, part: ChangePart): string =>
  readWords(site, { sectionId: part.section, nodeId: part.node });

const Problem = ({ words }: { words: string }) => (
  <p role="alert" className="text-xs text-red-700 dark:text-red-300">
    {words}
  </p>
);

/** The page's own bar: which page, or, while a part is being picked, what to press and how to stop. */
function PageBar({
  pages,
  pageId,
  onPage,
  picking,
  onCancel,
}: {
  pages: readonly { id: string; title: string; route: string }[];
  pageId: string;
  onPage: (id: string) => void;
  picking: boolean;
  onCancel: () => void;
}) {
  return (
    <div
      className={`flex min-h-12 shrink-0 items-center gap-3 border-b px-4 py-1.5 ${picking ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-800 dark:bg-brand-800' : 'border-slate-200 dark:border-slate-800'}`}
    >
      {pages.length > 1 ? (
        // The select fills what holds it, so its width is said here: the bar's words keep the rest.
        <div className="w-36 shrink-0">
          <PanelSelect aria-label="Page" value={pageId} onChange={(e) => onPage(e.target.value)}>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title || p.route}
              </option>
            ))}
          </PanelSelect>
        </div>
      ) : null}
      {picking ? (
        <>
          <p role="status" className="min-w-0 flex-1 text-xs font-medium text-pretty">
            Press the words, picture or button this rule should change
            <span className="max-sm:hidden"> · Esc to stop</span>
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="touch-target relative shrink-0 cursor-pointer rounded px-1 text-xs font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Cancel
          </button>
        </>
      ) : null}
    </div>
  );
}

/** A day and a quarter hour. */
function WhenFields({
  label,
  value,
  invalid = false,
  onChange,
}: {
  label: string;
  value: DateTime;
  invalid?: boolean;
  onChange: (next: DateTime) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,7rem)] gap-2">
      <PanelField label={label}>
        {(id) => (
          <DateInput
            id={id}
            compact
            className="h-9 rounded-lg"
            value={value.on}
            invalid={invalid}
            clearable={false}
            onCommit={(on) => on && onChange({ ...value, on })}
          />
        )}
      </PanelField>
      <PanelField label="Time">
        {(id) => (
          <PanelSelect
            id={id}
            value={value.at}
            onChange={(e) => onChange({ ...value, at: e.target.value })}
          >
            {QUARTER_HOURS.map((q) => (
              <option key={q} value={q}>
                {readerClock(q)}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
    </div>
  );
}

type Link = NonNullable<NonNullable<TimedForm['notice']>['link']>;
function NoticeLink({
  site,
  link,
  onChange,
}: {
  site: Site;
  link: Link | undefined;
  onChange: (link: Link | null) => void;
}) {
  const id = useId();
  const home = site.pages[0]?.id ?? '';
  return (
    <div className="flex flex-col gap-2">
      <ShortcutSwitch
        label="Add a Link"
        checked={link !== undefined}
        onChange={(on) =>
          onChange(on ? { words: 'Find Out More', to: { kind: 'page', pageId: home } } : null)
        }
      />
      {link ? (
        <>
          <label htmlFor={id} className={LABEL}>
            Link Words
          </label>
          <TextInput
            id={id}
            compact
            maxLength={NOTICE_LINK_WORDS_MAX}
            value={link.words}
            onChange={(e) => onChange({ ...link, words: e.target.value })}
          />
          <LinkField
            site={site}
            value={link.to}
            onChange={(to) => onChange(to ? { ...link, to } : null)}
          />
        </>
      ) : null}
    </div>
  );
}

/** The one part a part's window changes: what it is, where, and what it becomes. */
function PartBlock({
  site,
  part,
  onChange,
  onPick,
}: {
  site: Site;
  part: ChangePart;
  onChange: (next: ChangePart) => void;
  onPick: () => void;
}) {
  const at = pickPart(site, part.section, part.node);
  const section = site.sections.find((s) => s.id === part.section);
  const page = site.pages.find((p) => p.id === section?.pageId)?.title ?? 'Every Page';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-[13px] font-semibold text-slate-900 dark:text-slate-50">
            {part.name ?? 'The part'}
          </p>
          <p className={HINT}>
            On {page}
            {section?.componentId
              ? '. It is in a component, so it changes everywhere it is used'
              : ''}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0 whitespace-nowrap"
          onClick={onPick}
        >
          Pick Another
        </Button>
      </div>
      {at.ok ? (
        <>
          <p className={LABEL}>While the Rule Is On</p>
          <PartFields site={site} part={part} fields={at.part.fields} onChange={onChange} />
        </>
      ) : (
        <Callout tone="warning">{`This part can’t be changed now. ${at.why}`}</Callout>
      )}
    </div>
  );
}

/** Also Change While It's Up: the opening hours where the site has some, and any other part. */
function AlsoChange({
  site,
  parts,
  hours,
  onParts,
  onPick,
  onHours,
}: {
  site: Site;
  parts: readonly ChangePart[];
  hours: (PickedPart & { text: string }) | null;
  onParts: (parts: ChangePart[]) => void;
  onPick: () => void;
  onHours: (part: PickedPart) => void;
}) {
  const has = hours && parts.some((p) => p.node === hours.nodeId);
  return (
    <section aria-label="Also Change While It’s Up" className="flex flex-col gap-2.5">
      <h3 className={LABEL}>Also Change While It’s Up</h3>
      {parts.map((p, i) => {
        const at = pickPart(site, p.section, p.node);
        return (
          <div
            key={`${p.section}/${p.node}`}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
          >
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 break-words text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                {p.node === hours?.nodeId ? 'Opening hours' : (p.name ?? 'A part')}
              </p>
              <button
                type="button"
                aria-label={`Leave ${p.name ?? 'this part'} as It Is`}
                onClick={() => onParts(parts.filter((_, j) => j !== i))}
                className="touch-target relative grid size-7 cursor-pointer place-items-center rounded-md text-slate-600 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RemoveIcon aria-hidden />
              </button>
            </div>
            {at.ok ? (
              <PartFields
                site={site}
                part={p}
                fields={at.part.fields}
                onChange={(next) => onParts(parts.map((o, j) => (j === i ? next : o)))}
              />
            ) : (
              <p className={HINT}>{at.why}</p>
            )}
          </div>
        );
      })}
      {hours && !has ? (
        <AddRow
          label="Opening Hours"
          line={`“${hours.text}” becomes “Closed for the holidays”`}
          onClick={() => onHours(hours)}
        />
      ) : null}
      <AddRow label="A Button or Another Part" line="Press it on the page" onClick={onPick} />
    </section>
  );
}

const AddRow = ({ label, line, onClick }: { label: string; line: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:border-slate-700 dark:hover:bg-slate-800"
  >
    <span aria-hidden className="text-brand-700 dark:text-brand-300">
      <PlusIcon />
    </span>
    <span className="min-w-0">
      <span className="block text-[13px] font-medium text-slate-900 dark:text-slate-50">
        {label}
      </span>
      <span className={`block break-words ${HINT}`}>{line}</span>
    </span>
  </button>
);

/** The same parts as a list, for a keyboard or a screen reader. */
export function PickFromList({
  site,
  pageId,
  onPick,
}: {
  site: Site;
  pageId: string;
  onPick: (part: PickedPart) => void;
}) {
  const parts = useMemo(() => pickableParts(site, pageId), [site, pageId]);
  return (
    <PanelField label="Pick From a List">
      {(id) => (
        <PanelSelect
          id={id}
          value=""
          onChange={(e) => {
            const part = parts[Number(e.target.value)];
            if (part) onPick(part);
          }}
        >
          <option value="">{parts.length ? 'Pick a part' : 'Nothing to pick here'}</option>
          {parts.map((p, i) => (
            <option key={`${p.sectionId}/${p.nodeId}`} value={i}>
              {p.name}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
}

/** The builder's Press It on the Page: the page alone, to press; the builder comes back with the pick in place. */
export function PickWindow({ site, done }: { site: Site; done: (picked: Picked | null) => void }) {
  const titleId = useId();
  const pages = useMemo(() => site.pages.filter((p) => !isCollectionRoute(p.route)), [site]);
  const current = useSiteEditor((s) => s.pageId);
  const [pageId, setPageId] = useState(
    () => pages.find((p) => p.id === current)?.id ?? pages[0]?.id ?? '',
  );
  const [refused, setRefused] = useState<string | null>(null);
  const take = (pick: PartPick) => {
    if (!pick.ok) return setRefused(pick.why);
    const { sectionId, nodeId, name, fields } = pick.part;
    done({ section: sectionId, node: nodeId, name, field: fields[0] ?? 'text' });
  };
  const none = useMemo(() => [], []);
  return (
    <Dialog
      open
      modal
      size="3xl"
      phoneSheet={false}
      titleId={titleId}
      onClose={() => done(null)}
      className="h-[min(46rem,calc(100dvh-2rem))] max-h-none overflow-hidden"
    >
      <h2 id={titleId} className="sr-only">
        Pick a Part of the Page
      </h2>
      <PageBar
        pages={pages}
        pageId={pageId}
        onPage={setPageId}
        picking
        onCancel={() => done(null)}
      />
      <div className="min-h-0 flex-1">
        <PickPage
          site={site}
          pageId={pageId}
          parts={none}
          picking
          onPick={take}
          onStop={() => done(null)}
          label="Press the part this rule should change"
        />
      </div>
      <footer className="flex shrink-0 flex-wrap items-end gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
        <p role="status" className={`${HINT} min-w-0 flex-1 basis-48`}>
          {refused ?? 'Tab moves from part to part, Enter picks one.'}
        </p>
        <div className="w-64 max-w-full">
          <PickFromList site={site} pageId={pageId} onPick={(part) => take({ ok: true, part })} />
        </div>
      </footer>
    </Dialog>
  );
}
