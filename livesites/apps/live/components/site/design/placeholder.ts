// Every livesites field's example words (docs/specs/004-interface-design/site-editor.md "Right panel"): quieter than
// words typed in. Slate-400 on white; in dark, slate-400 at 80%, which still reads at 5:1 on a field's slate-950 box
// (secondary text in dark is never slate-500, color-scheme.md) but sits under the labels' slate-400, where plain
// slate-400 read nearly as bright as the slate-100 of real words (Thomas, 2026-12-30, decision 5A: Add Page's
// "Like Menu" and "/menu").
export const PLACEHOLDER = 'placeholder:text-slate-400 dark:placeholder:text-slate-400/80';
