'use client';

// A Dashboard's settings (docs/specs/026-plan/plan-tabs.md "Dashboard Settings", configure.md): **Configure
// Dashboard**, from the corner's Dashboard tool (an Editor's alone), as a Board tab's board is set up. Its layouts are
// presets while no slot holds anything (starting over then loses nothing), and its Fine-Tune tiles are Dashboard
// Setup (its name, Add Row, Clear Dashboard), Background (plain or tinted) and Layouts (start over from one, with Undo
// in a toast once slots hold something, undo-not-confirm.md). Show Me sits in its header. Each change one undo step.
import { isComposingKey } from '@liveworkspace/ui';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  DASHBOARD_PRESETS,
  DASHBOARD_ROWS_MAX,
  addDashboardRow,
  clearDashboard,
  relayoutDashboard,
  setDashboardBackground,
  type DashboardBackground,
  type DashboardLayout,
} from '@liveplanner/project';
import { TextInput, lucideGlyph } from '@liveplanner/ui';
import {
  lucideEraser,
  lucideLayoutGrid,
  lucidePanelsTopLeft,
  lucidePaintbrush,
  lucideBetweenHorizontalEnd,
} from '@liveworkspace/icons/lucide';
import { BoardSettingsSection } from '@/components/palette/PlanBoardMenuSection';
import { useUndoableAction } from '@liveworkspace/ui/undo';
import { useCanvasSurface } from '@/components/canvas/CanvasSurfaceContext';
import type { PlanTabActions } from '@/hooks/plan/usePlanTabActions';
import { trackSetup } from '../track-board-setup';
import { ConfigureDialog } from '../configure/ConfigureDialog';
import { ConfigurePresetCard } from '../configure/configure-parts';
import { dashboardConfigureHeroArt } from '../configure/configure-hero-arts';
import {
  setConfiguring,
  useConfiguringHere,
  useRegisterConfigurable,
} from '@/hooks/plan/configure-store';
import type { PlanPalette } from '../plan-palette';
import { DashboardLayoutPicture } from '../DashboardLayoutPicture';
import { SettingsActionTile, SettingsBody, SettingsField } from '../settings-panel-parts';
import { planPalette } from '../plan-palette';
import { dashboardRowCount, revealNewRow } from './reveal-new-row';
import { useSlotDraft } from './useSlotDraft';
import { useMaximisedPlanId } from '@/hooks/plan/maximised-plan';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import {
  DashboardShowMeButton,
  DashboardTourStage,
  useDashboardTour,
  useDashboardTourOffer,
} from '@/components/tour/DashboardTour';

const SetupGlyph = lucideGlyph(lucideLayoutGrid, 14);
const LookGlyph = lucideGlyph(lucidePaintbrush, 14);
const LayoutGlyph = lucideGlyph(lucidePanelsTopLeft, 14);
const AddRowGlyph = lucideGlyph(lucideBetweenHorizontalEnd, 18);
const ClearGlyph = lucideGlyph(lucideEraser, 18);

const NAME_MAX = 80;
const newId = () => crypto.randomUUID();

type Section = 'setup' | 'look' | 'layout';

// The cog's card, portalled onto the canvas at its top right.
export function DashboardSettings({
  canvas,
  canEdit,
  name,
  layout,
  actions,
  onRename,
}: {
  canvas: HTMLElement;
  // The dashboard is an Editor's to change (share-roles); anyone else gets no Configure.
  canEdit: boolean;
  name: string;
  layout: DashboardLayout;
  actions: PlanTabActions;
  onRename?: ((name: string) => void) | undefined;
}) {
  // A board, view or Sheet maximised from a slot covers the page and brings its own cog: the dashboard's Configure
  // steps aside until it is restored (plan-tabs.md "Dashboard Settings").
  const covered = useMaximisedPlanId() !== null;
  const palette = planPalette(useCanvasSurface(), {});
  // Show Me: the tour of arranging and filling this dashboard, run on the page (plan-tabs.md "Show Me").
  const { tour, offered } = useDashboardTour(!canEdit || covered);
  // The Dashboards tour, on the footer's Start Tour button while the dashboard is open (plan-tour.md "The Dashboards
  // tour").
  useDashboardTourOffer({ tour, offered, canWork: canEdit && !covered });
  // The corner's Dashboard tool opens Configure Dashboard (configure.md "Where it opens").
  useRegisterConfigurable('dashboard', DASHBOARD_TARGET, canEdit && !covered);
  const configuring = useConfiguringHere('dashboard', DASHBOARD_TARGET);
  if (!canEdit || covered) return null;
  const close = () => setConfiguring(false);
  return (
    <>
      {configuring ? (
        <ConfigureDialog
          kind="Dashboard"
          subtitle="Start from a preset, then fine-tune any part."
          hero={dashboardConfigureHeroArt}
          anchorSelector={DASHBOARD_CONFIGURE_ANCHOR}
          help={<HelpArticleLink article="planDashboards" variant="header" />}
          headerEnd={
            // No room beside the title on a phone, as Configure Form's Show Me Around: the tour stays on Learn there.
            <span className="max-sm:hidden">
              <DashboardShowMeButton
                tour={tour}
                onStart={() => {
                  offered(false);
                  close();
                }}
              />
            </span>
          }
          presets={layoutPresets(layout, actions, palette)}
          onClose={close}
        >
          <DashboardSettingsPanel
            name={name}
            layout={layout}
            actions={actions}
            onRename={onRename}
            onClose={close}
          />
        </ConfigureDialog>
      ) : null}
      {createPortal(<DashboardTourStage tour={tour} layout={layout} />, canvas)}
    </>
  );
}

// One dashboard on screen at a time, so one name for it in the Configure store.
const DASHBOARD_TARGET = 'dashboard';
const DASHBOARD_CONFIGURE_ANCHOR = '[data-tour-id="configure-dashboard"]';

/** Whether the dashboard is laid out as a preset now: the same rows, heights and spans. */
export function layoutIs(
  layout: DashboardLayout,
  rows: readonly (readonly [number, readonly number[]])[],
) {
  return (
    layout.rows.length === rows.length &&
    layout.rows.every(
      (r, i) =>
        r.height === rows[i]![0] &&
        r.slots.length === rows[i]![1].length &&
        r.slots.every((x, j) => x.span === rows[i]![1][j]),
    )
  );
}

// The layouts as presets, only while no slot holds anything: starting over then loses nothing (configure.md
// "Dashboard presets"). Once something is in a slot, Fine-Tune's Layouts tile starts over, with Undo in a toast.
function layoutPresets(
  layout: DashboardLayout,
  actions: PlanTabActions,
  palette: PlanPalette,
): ReactNode[] {
  if (layout.rows.some((r) => r.slots.some((x) => x.content))) return [];
  return DASHBOARD_PRESETS.map((p) => (
    <ConfigurePresetCard
      key={p.id}
      title={p.name}
      detail={p.line}
      active={layoutIs(layout, p.rows)}
      art={(className) => (
        <span className={`${className} block [&>span]:!h-full`}>
          <DashboardLayoutPicture rows={p.rows} palette={palette} />
        </span>
      )}
      onPick={() => {
        actions.changeDashboard((l) => relayoutDashboard(l, p.id, newId), 'DashboardSlot', {
          prune: true,
        });
        trackSetup(`Preset.Dashboard.${p.id}`);
      }}
    />
  ));
}

function DashboardSettingsPanel({
  name,
  layout,
  actions,
  onRename,
  onClose,
}: {
  name: string;
  layout: DashboardLayout;
  actions: PlanTabActions;
  onRename?: ((name: string) => void) | undefined;
  onClose: () => void;
}) {
  const palette = planPalette(useCanvasSurface(), {});
  const [open, setOpen] = useState<Section | null>(null);
  const section = (id: Section) => ({
    open: open === id,
    onToggle: () => setOpen((s) => (s === id ? null : id)),
  });
  // Starting over and clearing act at once; the toast's Undo puts the layout and its slots back
  // (liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md).
  const offerUndo = useUndoableAction();
  const undoably = (message: string, undoLabel: string, run: () => () => boolean) => {
    let undo: (() => boolean) | null = null;
    void offerUndo({
      message,
      undoLabel,
      act: () => {
        undo = run();
        onClose();
      },
      undo: () => undo?.() ?? false,
    });
  };
  const holds = layout.rows.some((r) => r.slots.some((s) => s.content));
  const full = layout.rows.length >= DASHBOARD_ROWS_MAX;
  const startOver = (id: string) => {
    const preset = DASHBOARD_PRESETS.find((p) => p.id === id);
    const run = () =>
      actions.changeDashboard((l) => relayoutDashboard(l, id, newId), 'DashboardSlot', {
        prune: true,
      });
    if (!holds) {
      run();
      onClose();
      return;
    }
    undoably(`Started over as ${preset?.name ?? 'a new layout'}.`, 'Undo starting over', run);
  };
  return (
    <>
      <BoardSettingsSection
        title="Dashboard Setup"
        icon={<SetupGlyph />}
        summary={`${layout.rows.length} ${layout.rows.length === 1 ? 'row' : 'rows'}`}
        {...section('setup')}
      >
        <SettingsBody>
          {onRename ? (
            <SettingsField label="Name">
              <NameField name={name} onRename={onRename} />
            </SettingsField>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            <SettingsActionTile
              icon={<AddRowGlyph />}
              label="Add Row"
              disabled={full}
              onClick={() => {
                // The new row lands at the foot: close the cog and scroll it into view once drawn.
                const before = dashboardRowCount();
                actions.changeDashboard((l) => addDashboardRow(l, newId), 'DashboardRow');
                onClose();
                revealNewRow(before);
              }}
            />
            <SettingsActionTile
              icon={<ClearGlyph />}
              label="Clear Dashboard"
              disabled={!holds}
              onClick={() =>
                undoably('Cleared the dashboard.', 'Undo clearing the dashboard', () =>
                  actions.changeDashboard(clearDashboard, 'DashboardContent', { prune: true }),
                )
              }
            />
          </div>
          {full ? (
            <p className="px-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              A dashboard holds {DASHBOARD_ROWS_MAX} rows at most.
            </p>
          ) : null}
        </SettingsBody>
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Background"
        icon={<LookGlyph />}
        summary={layout.background === 'tint' ? 'Tinted' : 'Plain'}
        {...section('look')}
      >
        <SettingsBody>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Background">
            {BACKGROUNDS.map((b) => {
              const on = (layout.background ?? 'plain') === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() =>
                    actions.changeDashboard((l) => setDashboardBackground(l, b.id), 'DashboardLook')
                  }
                  className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border p-1.5 text-left transition ${
                    on
                      ? 'border-brand-400 ring-1 ring-brand-400'
                      : 'border-slate-200 hover:border-brand-300 dark:border-slate-700 dark:hover:border-brand-500/60'
                  }`}
                >
                  <span
                    aria-hidden
                    className="h-12 rounded-lg border border-slate-200 dark:border-slate-700"
                    style={{
                      backgroundColor:
                        b.id === 'tint'
                          ? `color-mix(in srgb, ${palette.focus} 10%, ${palette.surface})`
                          : palette.surface,
                    }}
                  />
                  <span className="px-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {b.label}
                  </span>
                  <span className="px-1 pb-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {b.detail}
                  </span>
                </button>
              );
            })}
          </div>
        </SettingsBody>
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Layouts"
        icon={<LayoutGlyph />}
        summary="Start over from a layout"
        width={340}
        {...section('layout')}
      >
        <SettingsBody>
          <p className="px-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            Start over from a layout: its empty slots take the place of these.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DASHBOARD_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => startOver(p.id)}
                aria-label={`${p.name}: ${p.line}`}
                className="flex cursor-pointer flex-col gap-1 rounded-xl border border-slate-200 p-1.5 text-left transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-slate-700 dark:hover:border-brand-500/60 dark:hover:bg-brand-500/10"
              >
                {/* The layout drawn small, in its own frame, kept short in the popover. */}
                <span className="block [&>span]:!h-16">
                  <DashboardLayoutPicture rows={p.rows} palette={palette} />
                </span>
                <span className="px-1 pb-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  {p.name}
                </span>
              </button>
            ))}
          </div>
        </SettingsBody>
      </BoardSettingsSection>
    </>
  );
}

const BACKGROUNDS: readonly { id: DashboardBackground; label: string; detail: string }[] = [
  { id: 'plain', label: 'Plain', detail: 'The canvas as it is.' },
  { id: 'tint', label: 'Tinted', detail: 'A soft wash of the theme’s colour.' },
];

// The tab's name, saved (trimmed, up to 80 characters) on Enter or leaving; Escape puts it back. Untouched, it follows
// a rename made elsewhere (a collaborator, the tab bar, an undo), so leaving it never puts the old name back.
function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useSlotDraft(name);
  const save = () => {
    const next = draft.trim();
    if (next && next !== name) onRename(next);
    else setDraft(name);
  };
  return (
    <TextInput
      aria-label="Name"
      value={draft}
      maxLength={NAME_MAX}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') save();
        else if (e.key === 'Escape') setDraft(name);
      }}
      onBlur={save}
    />
  );
}
