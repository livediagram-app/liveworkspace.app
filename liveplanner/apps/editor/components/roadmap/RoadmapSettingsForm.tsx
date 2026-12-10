'use client';

// Publish Roadmap's settings (docs/specs/026-plan/public-roadmap.md "The settings"): the Title and Intro, the board's
// Columns and Card Types and the allowlisted Fields as chips that flip, Voting, and Suggest an Idea (On This Page and
// the column its ideas land in, a form, or None), in the dialog's sections. The dialog
// decides what a change does: the settings to publish with, or a save that keeps the link. The title is handed up
// when the field is left (or Enter), so typing does not save on every key.
import { isComposingKey } from '@liveworkspace/ui';
import { useId, useState } from 'react';
import {
  ROADMAP_FIELDS,
  ROADMAP_FIELD_LABELS,
  ROADMAP_INTRO_MAX,
  ROADMAP_TITLE_MAX,
  type RoadmapBoard,
  type RoadmapField,
  type RoadmapForm,
  type RoadmapSettings,
} from '@liveplanner/api-schema';
import { Select, SettingsToggleRow, TextInput, lucideGlyph } from '@liveplanner/ui';
import {
  lucideCalendarCheck,
  lucideCalendarClock,
  lucideCircleCheck,
  lucideHash,
  lucideLayers,
  lucideTag,
  lucideTextQuote,
} from '@liveworkspace/icons/lucide';
import { PlanTypeGlyph } from '@/components/plan/plan-type-glyph';
import { ToggleList } from '@/components/primitives/ToggleList';
import { defaultIdeasStatus, formFits, toggled, withColumnToggled } from './roadmap-defaults';
import { RoadmapSection } from './RoadmapSection';

const DoneIcon = lucideGlyph(lucideCircleCheck, 14);

// No suggestion form, and the option that makes one when the roadmap is published.
const NO_FORM = '';
const CREATE_FORM = '__create__';
// Ideas on the page itself.
const ON_PAGE = '__page__';

// Each field's glyph on a soft tile, in the brand's tint.
const FIELD_ICONS: Readonly<Record<RoadmapField, ReturnType<typeof lucideGlyph>>> = {
  description: lucideGlyph(lucideTextQuote, 15),
  number: lucideGlyph(lucideHash, 15),
  type: lucideGlyph(lucideLayers, 15),
  labels: lucideGlyph(lucideTag, 15),
  start: lucideGlyph(lucideCalendarClock, 15),
  due: lucideGlyph(lucideCalendarCheck, 15),
};
const FIELD_DETAIL: Readonly<Record<RoadmapField, string>> = {
  description: 'The first lines of the card’s description',
  number: 'Its number on the board, like #42',
  type: 'Bug, Feature and the like, with its glyph',
  labels: 'Its labels, as coloured tags',
  start: 'When work on it starts',
  due: 'When it is due',
};
const TILE = 'flex size-7 items-center justify-center rounded-lg';
const FIELD_LABEL = 'text-sm font-medium text-slate-700 dark:text-slate-200';

function ColumnDot({ color }: { color: string | null }) {
  return (
    <span className={`${TILE} bg-slate-100 dark:bg-slate-800`}>
      <span
        className="size-2.5 rounded-full ring-2 ring-white dark:ring-slate-900"
        style={{ backgroundColor: color ?? 'rgb(148 163 184)' }}
      />
    </span>
  );
}

export function RoadmapSettingsForm({
  board,
  forms,
  settings,
  disabled,
  onChange,
  votesAdded = null,
  createForm,
  onTitleInput,
}: {
  board: RoadmapBoard;
  forms: readonly RoadmapForm[];
  settings: RoadmapSettings;
  disabled: boolean;
  onChange: (next: RoadmapSettings) => void;
  // The title as it is typed, before it is handed up: the preview's heading follows it.
  onTitleInput?: (title: string) => void;
  // The card types a published roadmap just gave Votes to, named for the line that says so (public-roadmap.md "The
  // settings"); it is never offered.
  votesAdded?: string | null;
  // Create a Suggestion Form, where the editor can make one: the dropdown's last option. Chosen, the form is made when
  // the roadmap is published (or at once on one already out). `hiddenColumn` is where its cards wait (null: none is
  // hidden yet, so it can't be offered).
  createForm?:
    | {
        pending: boolean;
        choose: (on: boolean) => void;
        busy: boolean;
        problem: string | null;
        hiddenColumn: string | null;
      }
    | undefined;
}) {
  const titleId = useId();
  const introId = useId();
  const formId = useId();
  const landId = useId();
  // What is typed is the field's own until it is handed up. A title or intro that changes outside it (a failed save
  // going back, a re-read) replaces it as the form renders: an effect ran only after the first key typed into a field
  // just drawn, and put the old text back over it (Work Tracker 1661).
  const savedIntro = settings.intro ?? '';
  const [title, setTitle] = useState(settings.title);
  const [intro, setIntro] = useState(savedIntro);
  const [given, setGiven] = useState({ title: settings.title, intro: savedIntro });
  if (given.title !== settings.title || given.intro !== savedIntro) {
    if (given.title !== settings.title) setTitle(settings.title);
    if (given.intro !== savedIntro) setIntro(savedIntro);
    setGiven({ title: settings.title, intro: savedIntro });
  }
  const commitIntro = () => {
    const next = intro.trim();
    if (next !== savedIntro) onChange({ ...settings, intro: next });
  };
  const ideas = settings.ideas ?? null;
  const landing = ideas ? board.columns.find((c) => c.status === ideas.status) : undefined;
  const commitTitle = () => {
    const next = title.trim();
    if (!next) {
      setTitle(settings.title);
      return;
    }
    if (next !== settings.title) onChange({ ...settings, title: next });
  };
  const typeOrder = board.types.map((t) => t.id);
  const lastColumn = settings.columns.length === 1;
  const lastType = settings.types.length === 1;
  const chosenForm = forms.find((f) => f.code === settings.formCode);
  // Columns, Card Types and Fields start closed; one open at a time keeps the page short (owner, 2026-11-17).
  const [openList, setOpenList] = useState<string | null>(null);
  const accordion = (key: string) => ({
    open: openList === key,
    onOpenChange: (o: boolean) => setOpenList(o ? key : null),
  });
  const suggest = (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={formId} className={FIELD_LABEL}>
        Suggest an Idea
      </label>
      <Select
        id={formId}
        value={createForm?.pending ? CREATE_FORM : ideas ? ON_PAGE : (settings.formCode ?? NO_FORM)}
        disabled={disabled || createForm?.busy}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CREATE_FORM) {
            createForm?.choose(true);
            onChange({ ...settings, ideas: null });
            return;
          }
          createForm?.choose(false);
          if (v === ON_PAGE) {
            const status = defaultIdeasStatus(board, settings.columns);
            onChange({ ...settings, formCode: null, ideas: status ? { status } : null });
            return;
          }
          onChange({ ...settings, ideas: null, formCode: v === NO_FORM ? null : v });
        }}
        selectClassName="w-full truncate"
        data-roadmap-form=""
      >
        <option value={ON_PAGE}>On This Page</option>
        <option value={NO_FORM}>None</option>
        {forms.map((f) => (
          <option key={f.code} value={f.code} disabled={!formFits(f, settings.columns)}>
            {f.heading || f.tabName}
            {formFits(f, settings.columns) ? '' : ' (its cards would show on the roadmap at once)'}
          </option>
        ))}
        {createForm?.hiddenColumn ? (
          <option value={CREATE_FORM}>＋ Create a Suggestion Form</option>
        ) : null}
      </Select>
      {ideas ? (
        <div className="mt-1 flex flex-col gap-1.5">
          <label htmlFor={landId} className={FIELD_LABEL}>
            New Ideas Land In
          </label>
          <Select
            id={landId}
            value={ideas.status}
            disabled={disabled}
            onChange={(e) => onChange({ ...settings, ideas: { status: e.target.value } })}
            selectClassName="w-full truncate"
            data-roadmap-ideas=""
          >
            {board.columns.map((c) => (
              <option key={c.status} value={c.status}>
                {c.name || 'Untitled'}
                {settings.columns.includes(c.status) ? '' : ' (hidden)'}
              </option>
            ))}
          </Select>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {landing && !settings.columns.includes(landing.status)
              ? `Visitors suggest ideas right on the page. They wait in ${landing.name || 'Untitled'} until you move them onto the roadmap.`
              : 'Visitors suggest ideas right on the page, and they show on the roadmap at once.'}
          </p>
        </div>
      ) : null}
      <p className="text-xs text-slate-500 dark:text-slate-400 empty:hidden">
        {ideas
          ? null
          : createForm?.busy
            ? 'Making the form…'
            : createForm?.pending
              ? `A new form is made as you publish; its cards wait in ${createForm.hiddenColumn} until you move them.`
              : chosenForm
                ? 'Suggestions land in a hidden column until you move them.'
                : createForm?.hiddenColumn
                  ? 'Pick a form, or create one: its cards wait in a hidden column.'
                  : 'Hide a column below to take suggestions: they wait there until you move them.'}
      </p>
      {createForm?.problem ? (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {createForm.problem}
        </p>
      ) : null}
    </div>
  );
  return (
    <div className="flex flex-col gap-7">
      <RoadmapSection
        title="Page"
        hint="The heading and intro visitors see, and how they send ideas."
        data="page"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={titleId} className={FIELD_LABEL}>
            Title
          </label>
          <TextInput
            id={titleId}
            value={title}
            maxLength={ROADMAP_TITLE_MAX}
            disabled={disabled}
            invalid={title.trim() === ''}
            onChange={(e) => {
              setTitle(e.target.value);
              onTitleInput?.(e.target.value);
            }}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (isComposingKey(e)) return;
              if (e.key === 'Enter') commitTitle();
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={introId} className={FIELD_LABEL}>
            Intro <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          </label>
          <TextInput
            id={introId}
            value={intro}
            maxLength={ROADMAP_INTRO_MAX}
            disabled={disabled}
            placeholder="Tell us what to build next. Vote for what matters to you."
            onChange={(e) => setIntro(e.target.value)}
            onBlur={commitIntro}
            onKeyDown={(e) => {
              if (isComposingKey(e)) return;
              if (e.key === 'Enter') commitIntro();
            }}
            data-roadmap-intro=""
          />
        </div>
        {suggest}
      </RoadmapSection>
      <RoadmapSection
        title="What Shows"
        hint="Only cards in shown columns, of shown types, with the fields you pick."
        data="shows"
      >
        <ToggleList
          title="Columns"
          hint="Only cards in shown columns appear. Keep triage hidden."
          noun="shown"
          data="roadmap-columns"
          {...accordion('roadmap-columns')}
          disabled={disabled}
          rows={board.columns.map((c) => ({
            id: c.status,
            label: c.name || 'Untitled',
            icon: <ColumnDot color={c.color} />,
            locked: lastColumn ? 'A roadmap shows at least one column.' : undefined,
          }))}
          on={(status) => settings.columns.includes(status)}
          onToggle={(status) => onChange(withColumnToggled(settings, status, board, forms))}
          onAll={(show) => {
            const columns = show
              ? board.columns.map((c) => c.status)
              : board.columns.slice(0, 1).map((c) => c.status);
            const form = forms.find((f) => f.code === settings.formCode);
            onChange({
              ...settings,
              columns,
              formCode: form && !formFits(form, columns) ? null : settings.formCode,
            });
          }}
        />
        {board.types.length > 1 ? (
          <ToggleList
            title="Card Types"
            hint="The types this board takes."
            noun="shown"
            data="roadmap-types"
            {...accordion('roadmap-types')}
            disabled={disabled}
            rows={board.types.map((t) => ({
              id: t.id,
              label: t.name,
              icon: <PlanTypeGlyph glyph={t.glyph} color={t.color} size={16} />,
              locked: lastType ? 'A roadmap shows at least one card type.' : undefined,
            }))}
            on={(id) => settings.types.includes(id)}
            onToggle={(id) =>
              onChange({ ...settings, types: toggled(settings.types, id, typeOrder) })
            }
            onAll={(show) =>
              onChange({ ...settings, types: show ? [...typeOrder] : typeOrder.slice(0, 1) })
            }
          />
        ) : null}
        <ToggleList
          title="Fields"
          hint="The title always shows. People and comments never do."
          noun="shown"
          data="roadmap-fields"
          {...accordion('roadmap-fields')}
          disabled={disabled}
          rows={ROADMAP_FIELDS.map((f) => {
            const Icon = FIELD_ICONS[f];
            return {
              id: f,
              label: ROADMAP_FIELD_LABELS[f],
              detail: FIELD_DETAIL[f],
              icon: (
                <span
                  className={`${TILE} bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300`}
                >
                  <Icon />
                </span>
              ),
            };
          })}
          on={(f) => settings.fields.includes(f as RoadmapField)}
          onToggle={(f) =>
            onChange({
              ...settings,
              fields: ROADMAP_FIELDS.filter((x) =>
                x === f ? !settings.fields.includes(x) : settings.fields.includes(x),
              ),
            })
          }
          onAll={(show) => onChange({ ...settings, fields: show ? [...ROADMAP_FIELDS] : [] })}
        />
      </RoadmapSection>
      <RoadmapSection title="Visitors" hint="What people with the link can do." data="visitors">
        <div className="-mx-2 flex flex-col">
          <SettingsToggleRow
            label="Voting"
            hint="Visitors may upvote a card, once per browser."
            checked={settings.voting}
            disabled={disabled}
            onToggle={() => onChange({ ...settings, voting: !settings.voting })}
          />
          <p role="status" className="mx-2 empty:hidden">
            {votesAdded ? (
              <span className="mt-1 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <DoneIcon />
                {votesAdded} cards now show their votes.
              </span>
            ) : null}
          </p>
        </div>
      </RoadmapSection>
    </div>
  );
}
