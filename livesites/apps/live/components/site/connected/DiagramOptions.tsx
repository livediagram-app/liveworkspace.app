'use client';
// A Diagrams section's choices (docs/specs/050-connected-content/connected-content.md "Choose how it shows"): its
// Show, then the diagram's tabs as checkboxes. A Show of one tab keeps one tick, a tick moving it; Gallery and Tabs
// take up to 12, in the order ticked.
import { DIAGRAM_SHOW_CHOICES, MANY_TABS, type ConnectDraft } from './connect-draft';
import { ShowToggle } from './option-parts';

const MAX_TABS = 12;

export function DiagramOptions({
  draft,
  onChange,
}: {
  draft: ConnectDraft;
  onChange: (patch: Partial<ConnectDraft>) => void;
}) {
  const many = MANY_TABS.includes(draft.diagramShow);
  // A one-tab Show draws the first ticked; the list shows that one ticked alone.
  const ticked = many ? draft.diagramTabs : draft.diagramTabs.slice(0, 1);
  const toggle = (id: string) => {
    const on = ticked.includes(id);
    if (!many) {
      if (!on) onChange({ diagramTabs: [id, ...draft.diagramTabs.filter((t) => t !== id)] });
      return;
    }
    // Gallery and Tabs keep at least one.
    if (on && ticked.length === 1) return;
    onChange({ diagramTabs: on ? ticked.filter((t) => t !== id) : [...ticked, id] });
  };
  return (
    <div className="flex flex-col gap-3">
      <ShowToggle
        choices={DIAGRAM_SHOW_CHOICES}
        value={draft.diagramShow}
        onChange={(diagramShow) => onChange({ diagramShow })}
      />
      {draft.diagramChoices.length ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            {many ? 'Tabs' : 'Tab'}
          </legend>
          {draft.diagramChoices.slice(0, 40).map((t) => {
            const on = ticked.includes(t.id);
            return (
              <label
                key={t.id}
                className="flex cursor-pointer items-center gap-2 text-sm text-slate-800 dark:text-slate-100"
              >
                <input
                  type={many ? 'checkbox' : 'radio'}
                  name="diagram-tab"
                  checked={on}
                  disabled={many && !on && ticked.length >= MAX_TABS}
                  onChange={() => toggle(t.id)}
                  className="size-4 accent-cyan-600"
                />
                <span className="truncate">{t.name}</span>
              </label>
            );
          })}
        </fieldset>
      ) : null}
    </div>
  );
}
