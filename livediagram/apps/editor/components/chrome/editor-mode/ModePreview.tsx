import { editorModeDescription, editorModeLabel, type EditorMode } from '@livediagram/document';
import { MODE_TINT, MODE_TOOLS } from './mode-menu-copy';
import { ModeKeyHint } from './ModeKeyHint';
import { ModePreviewArt } from './ModePreviewArt';

// The mode menu's preview pane (docs/specs/007-editor/editor-modes.md "The mode switch"): beside the list of modes in
// the switch menu (workbench's SwitchMenu, which ModeMenuChip opens), a picture, the description and the main tools of
// the mode pointed at, else focused, else the current one. Hidden under 640px, where each row shows its description,
// and from assistive technology, which hears the description on the row. It holds no button: choosing is the row's.
export function ModePreview({ mode, keyLeads }: { mode: EditorMode; keyLeads: boolean }) {
  const label = editorModeLabel(mode);
  return (
    <div
      aria-hidden
      data-mode-preview={mode}
      className="hidden w-72 flex-col gap-2.5 p-3.5 sm:flex"
    >
      <div className={`flex h-24 items-center justify-center rounded-lg ${MODE_TINT[mode]}`}>
        <ModePreviewArt mode={mode} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold text-slate-900 dark:text-white">{label}</span>
        {keyLeads ? <ModeKeyHint /> : null}
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {editorModeDescription(mode)}
      </p>
      <ul className="flex flex-wrap gap-1">
        {MODE_TOOLS[mode].map((tool) => (
          <li
            key={tool}
            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {tool}
          </li>
        ))}
      </ul>
    </div>
  );
}
