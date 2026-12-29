'use client';

// The item panel (docs/specs/026-plan/plan-board.md "Working on a board"): a wide modal in two columns.
// The main column holds the title and the type's tabs (docs/specs/026-plan/item-types.md); the Details
// panel beside it holds the fields in no tab, then who made the item and who last changed it. Every type's tabs end
// with Linked Cards (when a Card field can link to the type), Activity (the card’s history) and Hidden (values the type
// doesn’t show, when the card keeps any); on a phone it is one column and Details becomes the last tab. It opens on the
// type's first tab. Every field saves as it changes. It follows the item wherever someone moves it, and closes if
// someone deletes it.
import { CrossPlanBackLinks } from './cross-plan/CrossPlanBackLinks';
import { useEffect, useState, type ReactNode } from 'react';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { SparkleIcon, Tooltip } from '@liveplanner/ui';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';
import { tabKindOf } from '@liveplanner/project';
import { markResponseOpened } from '@/components/forms/fresh-responses';
import { useTitleFocus } from './use-title-focus';
import {
  BUILT_IN_FIELD_IDS,
  cardPanelLayoutOf,
  checklistProgress,
  commentsFieldsOf,
  detailFieldsOf,
  detailsLabelOf,
  detailsGlyphOf,
  tabGlyphOf,
  isArchived,
  isBuiltInFieldId,
  isFlagged,
  itemTitle,
  ITEM_TITLE_MAX,
  openBlockerCardsOf,
  requiredCustomFieldsOf,
  tabsOf,
  tabShown,
  typeIn,
  type Item,
  type ItemPerson,
  type ItemTypeDef,
  type LinkedGroup,
  type LabelUsesByField,
  type BoardStatusTypes,
  hasBlocksFields,
  hiddenValueCount,
  hiddenValuesOf,
  itemStatus,
  isTrashed,
} from '@liveplanner/items';
import { Chip } from '@liveplanner/ui';
import { HeaderCloseWell, HeaderMaximiseButton } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { DebouncedText } from './item-field-editors';
import { PlanTypeGlyph } from './plan-type-glyph';
import { ItemPanelMenu } from './ItemPanelMenu';
import { cardRefIn } from './card-ref';
import { useCardMorph } from './useCardMorph';
import { useItemRepeat } from './ItemRepeatLine';
import { useRunRule } from '@/components/automations/use-run-rule';
import { useCardThreadsContext } from './threads/CardThreadsContext';
import { useAutomationHistory } from '@/components/automations/set-by-automation';
import { SetByAutomationChip } from '@/components/automations/SetByAutomationChip';
import { LinkedCardsTab, linkedCardCount } from './LinkedCardsTab';
import { HiddenValuesTab } from './HiddenValuesTab';
import { UnofferedFieldNote } from './UnofferedFieldNote';
import { BlockedBySections } from './BlockedBy';
import { LinkedActionBanner } from './LinkedActionBanner';
import { ItemTrailCrumbs } from './ItemTrailCrumbs';
import { ItemKeyTag, ItemMaximiseButton, ItemTypePill } from './ItemPanelHeaderParts';
import { ItemStatusPill } from './ItemStatusPill';
import { typeChoices } from './type-choices';
import { PANEL_RESIZE_TRANSITION, panelSizeClass } from './item-panel-size';
import { useAnimatedMaximise } from './useAnimatedMaximise';
import { FLAG_COLOUR } from './item-flag';
import {
  ItemFieldEditor,
  fieldId,
  fieldLabel,
  labelsItsControl,
  type ItemFieldContext,
} from './ItemFieldEditor';
import { ItemDetailsRow, ItemMeta, ItemPanelSection } from './ItemPanelLayout';
import {
  ACTIVITY_TAB,
  DETAILS_TAB,
  HIDDEN_TAB,
  LINKED_TAB,
  ItemPanelTabBar,
  namedLinkedTab,
  panelTabs,
} from './ItemPanelTabs';
import { track } from '@/lib/telemetry';
import { CardActivityTab } from './threads/CardActivity';
import { CardThreads } from './threads/CardThreads';
import { usePlan } from './PlanContext';
import { CardLayoutView, type CardParts } from './card-layouts/card-parts';
import { CardComposer, type ComposerMode, type ReplyTo } from './card-layouts/CardComposer';
import { DetailsHeading } from './card-layouts/CommandCenter';
import { FileChips, MadeChanged, PullRequestCards, fileChipsOf } from './card-layouts/DetailParts';
import { checklistRowsOf, subtasksOf } from './card-layouts/card-layout-data';
import { PresenceDiscs } from './card-layouts/TimeParts';
import { PRACTICE_KEY } from '@/hooks/plan/practice-items';
import { CardImageViewerProvider } from './CardImageViewer';
import { cardPictureFields, cardPictures } from './card-images';
import { TAKES_HISTORY_ATTR } from '@/hooks/canvas/panel-history';

const NO_GROUPS: readonly LinkedGroup[] = [];
const NO_PHASES = new Map();
const NO_ITEMS = new Map<string, Item>();
const NO_STATUS_TYPES: BoardStatusTypes = new Map();

import type { ItemPanelProps } from './item-panel-props';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
export type { ItemPanelProps } from './item-panel-props';

// The panel: the Dialog stays mounted while the panel moves from card to card (a parent, a child, a crumb), so
// it opens once rather than sliding in again; the content is keyed by the card, so each starts on its first
// tab with its own clock.
export function ItemPanel(props: ItemPanelProps) {
  const { item, onClose } = props;
  // A response's card stops showing New once opened (docs/specs/030-forms/forms.md "Hearing about responses").
  useEffect(() => markResponseOpened(item), [item]);
  const mobile = useIsMobileViewport();
  // The size eases between the two (plan-board.md "Maximised"): a View Transition of the Dialog's panel.
  const [shownMaximised, onMaximise] = useAnimatedMaximise(!!props.maximised, props.onMaximise);
  const maximised = shownMaximised && !mobile;
  // It grows out of the card clicked and shrinks back into it (useCardMorph).
  const { probe: morphProbe, close: morphClose } = useCardMorph(item.id, onClose);
  return (
    <Dialog
      open
      onClose={morphClose}
      ariaLabel={
        item.key === PRACTICE_KEY ? 'Practice Card' : `Item ${cardRefIn(props.types)(item)}`
      }
      size="3xl"
      phoneSheet
      // The trap lands on the panel itself, never its first control (the type picker, which nobody opens a card
      // to change); on a desktop the title then takes focus (useTitleFocus), on a phone it stays on the panel so
      // no keyboard rises (docs/specs/026-plan/plan-board.md "Open an item").
      initialFocus="container"
      className={panelSizeClass(maximised)}
      resizeTransition={PANEL_RESIZE_TRANSITION}
    >
      <span ref={morphProbe} hidden />
      {/* Cmd/Ctrl+Z and redo reach the plan while the panel is open (hooks/canvas/panel-history.ts). */}
      <span hidden {...{ [TAKES_HISTORY_ATTR]: '' }} />
      <ItemPanelContent
        key={item.id}
        {...props}
        onClose={morphClose}
        maximised={maximised}
        onMaximise={onMaximise}
      />
    </Dialog>
  );
}

// A card's panel set in a page rather than floating over it (a Session tab's card, docs/specs/026-plan/session-tabs.md
// "The card"): the same content, with no close and no maximise, and the title never taking focus as the card changes
// under someone's keys. The page around it sizes it.
export function ItemPanelEmbedded(
  props: Omit<ItemPanelProps, 'onClose' | 'maximised' | 'onMaximise'> & {
    onClose?: () => void;
    // Room in px kept under the Details column, for what floats over the page's corner (a Session tab's cluster).
    detailsInset?: number;
    // The Inbox's card (items.md "The card in the Inbox"): drawn in its type's own layout (a Session tab's card keeps
    // Command Center), with the pinned comment box, opened on the tab holding `openOn`, a reply aimed at `replyTo`.
    ownLayout?: boolean;
    composer?: boolean;
    openOn?: string | undefined;
    replyTo?: ReplyTo;
  },
) {
  const { item } = props;
  useEffect(() => markResponseOpened(item), [item]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <span hidden {...{ [TAKES_HISTORY_ATTR]: '' }} />
      <ItemPanelContent key={item.id} {...props} onClose={props.onClose ?? noClose} embedded />
    </div>
  );
}

const noClose = () => {};
const noop = () => {};
const NO_PEOPLE: readonly ItemPerson[] = [];
const NO_LABELS: LabelUsesByField = new Map();

// A sample card drawn by the panel's own layouts (the type editor's Layout tab, item-types.md "Editing a type"): the
// same content with no title focus, menu, presence, Ask AI, maximise or close, and every write dropped. Its host
// makes it only a picture (inert, hidden from screen readers), so none of its values is ever saved.
export function ItemPanelSample({
  item,
  type,
  statuses,
  statusNames,
  openOn,
}: {
  item: Item;
  type: ItemTypeDef;
  statuses: readonly { status: string; name: string }[];
  statusNames: ReadonlyMap<string, string>;
  // A field to open on: the tab holding it is the one shown first.
  openOn?: string | undefined;
}) {
  return (
    <ItemPanelContent
      item={item}
      types={[type]}
      statuses={statuses}
      statusNames={statusNames}
      people={NO_PEOPLE}
      labels={NO_LABELS}
      canEdit
      onSave={noop}
      onPatch={noop}
      onType={noop}
      onOpenItem={noop}
      onTrash={noop}
      onDuplicate={noop}
      onFlag={noop}
      onArchive={noop}
      onClose={noop}
      trail={[item]}
      sample
      openOn={openOn}
    />
  );
}

function ItemPanelContent({
  item,
  types,
  statuses,
  people,
  labels,
  canEdit,
  canRetire = canEdit,
  onSave,
  onPatch,
  onType,
  onOpenItem,
  onTrash,
  onDuplicate,
  onFlag,
  onArchive,
  onClose,
  onEditType,
  onOfferField,
  onCopyLink,
  trail,
  linkedGroups = NO_GROUPS,
  fresh = false,
  onAddLinked,
  onLinkExisting,
  statusNames,
  linkedActions,
  maximised = false,
  onMaximise,
  statusTypes = NO_STATUS_TYPES,
  embedded = false,
  detailsInset = 0,
  sample = false,
  openOn,
  ownLayout = false,
  composer = false,
  replyTo: replyToFirst = null,
}: ItemPanelProps & {
  embedded?: boolean;
  detailsInset?: number;
  sample?: boolean;
  openOn?: string | undefined;
  ownLayout?: boolean;
  composer?: boolean;
  replyTo?: ReplyTo;
}) {
  const linkedPlace = linkedActions?.placeOf(item) ?? null;
  // A practice card of the Boards tour (plan-tour.md "Practice cards"): saved nowhere, so no menu and no comments.
  const practice = item.key === PRACTICE_KEY;
  const mobile = useIsMobileViewport();
  useTitleFocus(fieldId(item, 'title'), !mobile && canEdit && !embedded && !sample, fresh);
  // When the panel opened: the meta line says how long ago the last change was from here.
  const [now] = useState(() => Date.now());
  const type = typeIn(types, item.type);
  const repeat = useItemRepeat({ item, type, statuses, canSet: canRetire, now, onSave });
  // Run Rule (docs/specs/026-plan/automations.md "On cards"): null unless an Editor has a Run from a Card rule on.
  const runRules = useRunRule(item.id);
  // Set by Automation: the fields whose latest change was a rule's, read while a rule made the card's last change.
  const threadsCtx = useCardThreadsContext();
  const historyScope = threadsCtx?.threads.scope ?? null;
  const automationHistory = useAutomationHistory(historyScope, item);
  const setByAutomation = automationHistory.setBy;
  // Its tabs, less any whose Show When the card doesn't meet (docs/specs/026-plan/card-conditions.md "Show When"): read
  // from the card as everyone has it, so every viewer sees the same tabs; a hidden tab's values stay.
  const tabs = tabsOf(type).filter((t) => tabShown(type, t, item.fields));
  const offered = new Set<string>(type.fields);
  // The fields in no tab, then any built-in field the item holds a value in that its type does not
  // offer. A custom field's value its type no longer offers stays stored, unshown.
  const details = [
    ...detailFieldsOf(type),
    ...BUILT_IN_FIELD_IDS.filter(
      // Comments a type no longer offers stay on the card, out of the panel, like votes.
      (f) =>
        f !== 'title' &&
        f !== 'votes' &&
        f !== 'comments' &&
        !offered.has(f) &&
        item.fields[f] !== undefined,
    ),
  ];
  // The type's tabs, then Linked Cards when a Card field can link to the type, then Activity, then (on a phone)
  // Details at the far right; the panel opens on the first.
  const linked = linkedGroups.length > 0;
  // The values it keeps that its type doesn't show (item-types.md "The Hidden tab"): one pass over its keys, which the
  // React Compiler memoises on its fields, type and catalogue.
  const hidden = hiddenValuesOf(item, type, types);
  const shownTabs = panelTabs(
    tabs.map((t) => ({ ...t, glyph: tabGlyphOf(t) })),
    mobile
      ? {
          id: DETAILS_TAB,
          label: detailsLabelOf(type),
          fields: details,
          glyph: detailsGlyphOf(type),
        }
      : null,
    linked ? linkedCardCount(linkedGroups) : null,
    hiddenValueCount(hidden),
  );
  const [picked, setPicked] = useState<string>(
    () => (openOn && shownTabs.find((t) => t.fields.includes(openOn))?.id) || shownTabs[0]!.id,
  );
  const current = shownTabs.find((t) => t.id === picked) ?? shownTabs[0]!;
  // The open tab hidden by its Show When: the card goes back to its first tab (Overview), and stays there when the tab
  // shows again.
  if (!shownTabs.some((t) => t.id === picked)) setPicked(shownTabs[0]!.id);
  const pick = (id: string) => {
    // Picking Activity reads the card's history (items.md "History" "Where it shows").
    if (id === ACTIVITY_TAB && current.id !== ACTIVITY_TAB) track('Plan', 'Toggled', 'ActivityOn');
    if (id === HIDDEN_TAB && current.id !== HIDDEN_TAB) track('Plan', 'Opened', 'HiddenValues');
    setPicked(id);
  };
  // The tab a field is on, for a part that opens where it is edited (the checklist, the conversation).
  const tabOf = (f: string): string | null =>
    shownTabs.find((t) => t.fields.includes(f))?.id ?? null;
  // The card's layout (docs/specs/026-plan/item-types.md "Card layouts"): a practice card and a Session tab's card
  // keep Command Center, as they keep their one look; the Inbox's card keeps its type's.
  const layout = practice || (embedded && !ownLayout) ? 'command-center' : cardPanelLayoutOf(type);
  const plan = usePlan();
  // The composer's side (Comment or Ask AI) and the thread a reply goes to, shared with the header's Ask AI.
  const [composerMode, setComposerMode] = useState<ComposerMode>('comment');
  const [replyTo, setReplyTo] = useState<ReplyTo>(replyToFirst);
  const editor = useOptionalEditorContext();
  const aiOn = useAiEnabled();
  // Plan AI answers on a Board tab, for someone signed in, with AI on (plan-ai.md "The button").
  const canAsk =
    aiOn &&
    !practice &&
    !embedded &&
    !sample &&
    !!editor?.accountUserId &&
    tabKindOf(editor.activeTab) === 'board';
  // The pinned comment box shows as CardComposer decides (a Comments field and the right to comment, or Plan AI), never
  // on a practice card, a Session tab's card or a sample (whose foot then shows fields instead); the Inbox's card has it.
  const hasComposer =
    !practice &&
    (!embedded || composer) &&
    !sample &&
    ((!!threadsCtx?.canComment && commentsFieldsOf(type).length > 0) || canAsk);
  const askAi = () => {
    setComposerMode('ask');
    track('Plan', 'Opened', 'CardAskAi');
  };
  const ctx: ItemFieldContext = {
    item,
    type,
    statuses,
    people,
    labels,
    canEdit,
    onSave,
    onPatch,
    onOpenItem,
  };

  // A card's Blocked By sections sit on the type's first tab, before Comments, since they say what stops it
  // (docs/specs/026-plan/item-types.md "Blocked By"). The Linked as sections sit on the Linked Cards tab, even with no
  // cards in them: the generated one, or the type's own tab of that name, before its Comments ("The Linked Cards tab").
  const firstTabId = tabs[0]?.id;
  const blockedOnFirst = hasBlocksFields([type]);
  const linkedHostId = linked ? (namedLinkedTab(tabs)?.id ?? LINKED_TAB) : null;
  const linkedSection = (
    <LinkedCardsTab
      key="linked-cards"
      item={item}
      groups={linkedGroups}
      types={types}
      statusNames={statusNames}
      canAdd={canEdit && !!onAddLinked}
      onOpen={(id) => onOpenItem(id, 'ChildCard')}
      onAdd={(...made) => onAddLinked?.(...made)}
      onLinkExisting={onLinkExisting}
    />
  );
  // What a type's own tab adds before its Comments: the Blocked By sections on the first, the Linked as sections on
  // one named Linked Cards (both when the first is that one).
  const inserted = (id: string): ReactNode[] => [
    // The cards of other plans linking here (item-types.md "Back-links"), drawn only when there is a row to show.
    ...(id === firstTabId && !practice && !sample
      ? [<CrossPlanBackLinks key="back-links" scope={plan?.itemsScope} itemId={item.id} />]
      : []),
    ...(id === firstTabId && blockedOnFirst
      ? [
          <BlockedBySections
            key="blocked-by"
            item={item}
            type={type}
            onOpen={(cardId) => onOpenItem(cardId, 'ChildCard')}
          />,
        ]
      : []),
    ...(id === linkedHostId ? [linkedSection] : []),
  ];
  const currentInserted = inserted(current.id);

  // The breadcrumb, the shared back bar, takes a row of its own above the header, so neither it nor the type picker
  // is squeezed.
  const trailRow =
    trail.length > 1 ? (
      <div className="border-b border-slate-200 px-3 pt-1.5 dark:border-slate-700">
        <ItemTrailCrumbs
          trail={trail}
          types={types}
          onBack={(id) => onOpenItem(id, 'Breadcrumb')}
        />
      </div>
    ) : null;

  const askLabel = `Ask AI about ${cardRefIn(types)(item)}`;
  // The ⋯ menu: inside the Help and close pill wherever the pill shows (close-button.md "The ⋯ menu, inside the
  // pill"), loose only where the panel has no pill of its own (embedded in a Session page). On a phone it leads with
  // Ask AI, which leaves the header's row so the status pill shows whole (plan-board.md "status pill").
  const pill = !(embedded || sample);
  const menu =
    practice || sample ? null : (
      <ItemPanelMenu
        itemRef={cardRefIn(types)(item)}
        canEdit={canEdit}
        canRetire={canRetire}
        archived={isArchived(item)}
        flagged={isFlagged(item)}
        onDuplicate={onDuplicate}
        onFlag={onFlag}
        onArchive={onArchive}
        onTrash={onTrash}
        onEditType={onEditType}
        onCopyLink={onCopyLink}
        repeat={repeat.menu}
        runRules={canEdit ? runRules : null}
        onMerge={
          plan?.startMerge && !isTrashed(item) ? () => plan.startMerge?.(item.id) : undefined
        }
        inPill={pill}
        askAi={canAsk && mobile ? { label: askLabel, onAsk: askAi } : null}
      />
    );

  const header = (
    // Its right end keeps clear of whatever the page lays over it (`--item-head-end`: a Session page's corner card).
    // A phone's row is a step tighter, so the status pill has the room.
    <div className="flex min-h-12 min-w-0 items-center gap-1.5 py-2 pl-4 pr-4 sm:gap-2 sm:pl-6 sm:pr-[var(--item-head-end,1.5rem)]">
      {/* The current card: its type picker and number, the trail's end (not a link). A phone's picker is its
          glyph and chevron, the name left to the picker's list and its accessible name. */}
      <ItemTypePill
        type={type}
        value={item.type}
        types={typeChoices(types, statusTypes, item)}
        canEdit={canEdit}
        onType={onType}
        compact={mobile}
      />
      {practice ? (
        <Chip className="bg-brand-700 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-brand-600">
          Practice
        </Chip>
      ) : (
        <ItemKeyTag text={cardRefIn(types)(item)} />
      )}
      {/* On a phone, the card's column, a tap from moving it (plan-board.md "status pill"). */}
      {mobile ? (
        <ItemStatusPill
          item={item}
          type={type}
          statuses={statuses}
          canEdit={canEdit}
          onSave={onSave}
        />
      ) : null}
      {isFlagged(item) ? (
        <span
          className={`flex shrink-0 items-center gap-1 rounded-full py-0.5 text-[11px] font-semibold ${mobile ? 'px-1.5' : 'px-2'}`}
          style={{ color: FLAG_COLOUR, backgroundColor: `${FLAG_COLOUR}14` }}
        >
          <PlanTypeGlyph glyph="flag" size={12} color={FLAG_COLOUR} />
          {/* A phone's is its flag alone, still named. */}
          <span className={mobile ? 'sr-only' : 'text-optical-line'}>Flagged</span>
        </span>
      ) : null}
      <span className="flex-1" />
      {practice || sample ? null : <PresenceDiscs presence={plan?.presence?.get(item.id)} />}
      {/* A desktop's Ask AI; a phone's is the ⋯ menu's first row. */}
      {canAsk && !mobile ? (
        <Tooltip label={askLabel}>
          <button
            type="button"
            aria-label={askLabel}
            aria-pressed={composerMode === 'ask'}
            onClick={askAi}
            className="touch-target relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-violet-700 transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.96] motion-reduce:active:scale-100 dark:text-violet-300 dark:hover:bg-violet-500/10"
          >
            <SparkleIcon size={16} aria-hidden />
          </button>
        </Tooltip>
      ) : null}
      {pill ? null : menu}
      {/* A desktop's Maximise Card: inside the pill, just before the close (close-button.md "Maximise, inside the
          pill"); loose only where the panel has no pill of its own. */}
      {onMaximise && !mobile && !pill ? (
        <ItemMaximiseButton maximised={maximised} onToggle={onMaximise} />
      ) : null}
      {pill ? (
        <HeaderCloseWell
          help={<HelpArticleLink article="planCards" variant="header" />}
          menu={menu}
          maximise={
            onMaximise && !mobile ? (
              <HeaderMaximiseButton
                label={maximised ? 'Minimise Card' : 'Maximise Card'}
                maximised={maximised}
                onClick={() => onMaximise(!maximised)}
              />
            ) : undefined
          }
          onClose={onClose}
        />
      ) : null}
    </div>
  );

  const meta = <ItemMeta item={item} now={now} />;
  // Its required custom fields, marked after their names (docs/specs/026-plan/item-types.md "Required fields").
  const requiredIds = new Set(requiredCustomFieldsOf(type).map((r) => r.id));

  // A Details row: label beside its control on a wide screen, above it in the phone's tab. A linked card's assignee
  // is its action's: shown, not picked here.
  const lockedAssignee = !!linkedPlace && canEdit;
  const detailRow = (f: string) => (
    <ItemDetailsRow
      key={f}
      field={f}
      label={fieldLabel(type, f)}
      htmlFor={labelsItsControl(type, f) ? fieldId(item, f) : undefined}
      required={requiredIds.has(f)}
      wide={maximised}
    >
      {f === 'assignee' && lockedAssignee ? (
        <>
          <ItemFieldEditor f={f} ctx={{ ...ctx, canEdit: false }} />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Set on the action</p>
        </>
      ) : (
        <ItemFieldEditor f={f} ctx={ctx} />
      )}
      {setByAutomation.has(f) ? <SetByAutomationChip /> : null}
      {offered.has(f) || !isBuiltInFieldId(f) ? null : (
        <UnofferedFieldNote
          typeLabel={type.label}
          onAdd={onOfferField && !practice ? () => onOfferField(f) : undefined}
        />
      )}
    </ItemDetailsRow>
  );

  // A type's Comments fields draw their own heading line (the open count and New Thread beside the label).
  const commentFields = new Set(commentsFieldsOf(type));

  // A main-column field: its name over its editor.
  const mainField = (f: string): ReactNode => {
    if (commentFields.has(f) && practice)
      return (
        <ItemPanelSection key={f} heading={fieldLabel(type, f)}>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Comments are kept on real cards. This one is practice, on your screen alone.
          </p>
        </ItemPanelSection>
      );
    if (commentFields.has(f))
      return (
        <CardThreads key={f} item={item} type={type} field={f} heading={fieldLabel(type, f)} />
      );
    return (
      <ItemPanelSection
        key={f}
        field={f}
        heading={fieldLabel(type, f)}
        htmlFor={labelsItsControl(type, f) ? fieldId(item, f) : undefined}
        required={requiredIds.has(f)}
      >
        <ItemFieldEditor f={f} ctx={ctx} />
      </ItemPanelSection>
    );
  };

  // The parts every layout arranges (docs/specs/026-plan/plan-board.md "The card layouts"), from what the plan holds.
  const phases = plan?.statusPhases ?? NO_PHASES;
  const items = plan?.items ?? NO_ITEMS;
  const doneOf = (c: Item) => phases.get(itemStatus(c) ?? '') === 'done';
  const checklistTab = offered.has('checklist') ? tabOf('checklist') : null;
  const checklistValue = item.fields['checklist'];
  const checklistRows = checklistRowsOf(checklistValue);
  const progress = {
    checklist: offered.has('checklist') ? checklistProgress(item) : null,
    checklistRows,
    // Ticks a step where the summary lists it, as the Checklist field does; none for someone who can't edit.
    onTick: canEdit
      ? (i: number) =>
          void onSave(
            'checklist',
            checklistRows.map((r, j) => (j === i ? { ...r, done: !r.done } : r)),
          )
      : undefined,
    // The checklist's own field is on the tab showing: a summary right above it would say it twice.
    checklistShown: current.fields.includes('checklist'),
    subtasks: subtasksOf(linkedGroups, phases),
    onChecklist: checklistTab ? () => pick(checklistTab) : undefined,
    onOpen: (id: string) => onOpenItem(id, 'ChildCard'),
    statusNames,
    doneOf,
  };
  const blockers = openBlockerCardsOf(
    item,
    type,
    items,
    (st) => phases.get(st ?? '') === 'done',
  ).map((card) => ({ itemId: card.id, text: `${cardRefIn(types)(card)} ${itemTitle(card)}` }));
  const files = fileChipsOf(item, type);
  const attachmentsTab = tabOf('attachments');
  const pullRequests = <PullRequestCards item={item} type={type} now={now} />;
  const madeChanged = <MadeChanged meta={meta} item={item} offersVotes={offered.has('votes')} />;
  const detailsBody = (
    <>
      {details.map(detailRow)}
      {pullRequests}
      <FileChips
        chips={files}
        onAttachments={attachmentsTab ? () => pick(attachmentsTab) : undefined}
      />
      {repeat.line}
      {madeChanged}
    </>
  );

  const tabPanel = (
    <div
      role="tabpanel"
      id={`item-${item.id}-panel-${current.id}`}
      aria-labelledby={`item-${item.id}-tab-${current.id}`}
    >
      {current.id === ACTIVITY_TAB ? (
        <CardActivityTab item={item} />
      ) : current.id === DETAILS_TAB ? (
        <div className="flex flex-col">{detailsBody}</div>
      ) : current.id === LINKED_TAB ? (
        linkedSection
      ) : current.id === HIDDEN_TAB ? (
        <HiddenValuesTab groups={hidden} ctx={ctx} canChange={canRetire && !practice} />
      ) : currentInserted.length > 0 ? (
        tabFieldsWithInserted(type, current.fields, mainField, currentInserted)
      ) : current.fields.length > 0 ? (
        current.fields.map(mainField)
      ) : (
        <p className="py-6 text-center text-[13px] text-slate-500 dark:text-slate-400">
          Nothing on this tab yet. Edit the card type to add fields to it.
        </p>
      )}
    </div>
  );

  const title = (size: 'md' | 'lg' | 'xl', onHero = false) => (
    <DebouncedText
      id={fieldId(item, 'title')}
      label="Title"
      value={itemTitle(item)}
      maxLength={ITEM_TITLE_MAX}
      // Enter saves the title and closes the card.
      onEnter={onClose}
      // A long title wraps to three lines, then scrolls; a short one keeps to one (plan-board.md "Look").
      wrapLines={3}
      required="A card needs a title, so its last one is back."
      placeholder="Title"
      disabled={!canEdit}
      onSave={(v) => onSave('title', v)}
      className={`-mx-2 mb-5 w-[calc(100%+1rem)] rounded-lg border border-transparent bg-transparent px-2 py-1 ${TITLE_SIZE[size]} font-semibold leading-snug tracking-tight outline-none transition ${onHero ? 'mb-2 text-white placeholder:text-white/70 hover:bg-white/10 focus:border-white/60 focus:bg-slate-950/40 focus:ring-2 focus:ring-white/30' : 'text-slate-900 hover:bg-slate-50 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20 dark:text-slate-50 dark:hover:bg-slate-800/50 dark:focus:bg-slate-950'}`}
    />
  );
  const banner =
    linkedPlace && linkedActions ? (
      <LinkedActionBanner
        tabName={linkedPlace.tabName}
        // Closes the panel and goes to the action.
        onShowOnCanvas={() => {
          onClose();
          linkedActions.showOnCanvas(item);
        }}
      />
    ) : null;
  const tabBar = (
    <ItemPanelTabBar itemId={item.id} tabs={shownTabs} current={current.id} onPick={pick} />
  );
  const parts: CardParts = {
    item,
    type,
    cardRef: cardRefIn(types)(item),
    statuses,
    statusNames,
    linkedGroups,
    canEdit,
    practice,
    sample,
    hasComposer,
    mobile,
    maximised,
    embedded,
    now,
    onSave,
    onPatch,
    onOpen: (id) => onOpenItem(id, 'ChildCard'),
    colour: type.color,
    trailRow,
    header,
    banner,
    title,
    tabBar,
    tabPanel,
    pickTab: pick,
    tabOf,
    commentsField: commentsFieldsOf(type)[0] ?? null,
    detailsHeading: <DetailsHeading glyph={detailsGlyphOf(type)} label={detailsLabelOf(type)} />,
    detailRows: details.map(detailRow),
    detailsLabel: detailsLabelOf(type),
    detailsInset,
    progress,
    blockers,
    files,
    onAttachments: attachmentsTab ? () => pick(attachmentsTab) : undefined,
    pullRequests,
    repeatLine: repeat.line,
    madeChanged,
    repeatDialog: repeat.dialog,
    detailsBody,
    composer: (placeholder) =>
      !hasComposer ? null : (
        <CardComposer
          item={item}
          type={type}
          cardRef={cardRefIn(types)(item)}
          mode={composerMode}
          onMode={setComposerMode}
          canAsk={canAsk}
          replyTo={replyTo}
          onReplyDone={(to) => setReplyTo((now) => (now === to ? null : now))}
          placeholder={placeholder}
        />
      ),
    composerMode,
    setReplyTo: (to) => {
      setReplyTo(to);
      setComposerMode('comment');
    },
  };
  // Every picture on the card opens the shared image viewer over it (plan-board.md "Viewing a card's pictures").
  return (
    <CardImageViewerProvider
      pictures={cardPictures(item, type, cardPictureFields(tabs, details))}
      enabled={!sample && !practice}
    >
      <CardLayoutView layout={layout} parts={parts} />
    </CardImageViewerProvider>
  );
}

const TITLE_SIZE = { md: 'text-[20px]', lg: 'text-[22px]', xl: 'text-[26px]' } as const;

// A tab's fields with sections (Blocked By, Linked as) placed before its first Comments field (or last when it has
// none).
function tabFieldsWithInserted(
  type: ItemTypeDef,
  fields: readonly string[],
  mainField: (f: string) => ReactNode,
  sections: readonly ReactNode[],
): ReactNode[] {
  const comments = new Set(commentsFieldsOf(type));
  const at = fields.findIndex((f) => comments.has(f));
  const cut = at < 0 ? fields.length : at;
  return [...fields.slice(0, cut).map(mainField), ...sections, ...fields.slice(cut).map(mainField)];
}
