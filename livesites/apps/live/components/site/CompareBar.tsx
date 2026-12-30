'use client';
// Compare (docs/specs/030-site/theme-studio.md "Presets"): while the look before the last theme change is drawn, a bar
// at the canvas's foot says so and takes you back to the new look. Nothing can be edited meanwhile.
import { Button } from '@livesites/ui';
import { setSiteEditor } from './site-editor-store';

export function CompareBar() {
  return (
    <div
      role="status"
      className="pointer-events-auto absolute bottom-20 left-1/2 z-[var(--z-panel)] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-200 bg-white py-2 pl-4 pr-2 text-sm text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <span className="font-medium">Showing the Look Before</span>
      <Button size="xs" onClick={() => setSiteEditor({ compare: null })}>
        Back to the New Look
      </Button>
    </div>
  );
}
