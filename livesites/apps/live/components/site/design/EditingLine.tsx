'use client';
// The Design panel's first line (docs/specs/004-interface-design/site-editor.md "Right panel"): which breakpoint an
// edit goes to, read only, as the device selector chose it (device-preview.md). Desktop is the base; Tablet and
// Phone override it, and say what they have of their own with Reset to Desktop.
import { lucideMonitor, lucideSmartphone, lucideTablet } from '@liveworkspace/icons/lucide';
import { Chip, HoverCard, lucideGlyph } from '@livesites/ui';
import type { Breakpoint } from '@livesites/design/site';
import { FRAME_LABEL } from '../site-frame';

const ICONS: Record<Breakpoint, ReturnType<typeof lucideGlyph>> = {
  desktop: lucideGlyph(lucideMonitor, 13),
  tablet: lucideGlyph(lucideTablet, 13),
  phone: lucideGlyph(lucideSmartphone, 13),
};

/** "alignment", "alignment and spacing", "alignment, size and spacing". */
export function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export function EditingLine({
  bp,
  own,
  onResetAll,
}: {
  bp: Breakpoint;
  /** What the selection has of its own at `bp`, in words. */
  own: readonly string[];
  onResetAll: () => void;
}) {
  const Icon = ICONS[bp];
  const words =
    bp === 'desktop'
      ? 'The base for every size.'
      : own.length === 0
        ? 'Changes here override Desktop.'
        : `Own ${listWords(own)}.`;
  return (
    <div
      data-site-editing={bp}
      role="status"
      className="flex min-h-11 items-center gap-2 border-b border-slate-100 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300"
    >
      <HoverCard
        title={`Editing ${FRAME_LABEL[bp]}`}
        description="The device shown decides which breakpoint you edit. Choose a device at the toolbar's left to edit another."
      >
        <Chip
          icon={<Icon />}
          className="h-[22px] gap-1.5 bg-slate-100 px-2 text-[11.5px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {FRAME_LABEL[bp]}
        </Chip>
      </HoverCard>
      {bp !== 'desktop' && own.length > 0 ? (
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-cyan-600 dark:bg-cyan-400" />
      ) : null}
      <span className="min-w-0 flex-1 leading-snug">{words}</span>
      {bp !== 'desktop' && own.length > 0 ? (
        <button
          type="button"
          onClick={onResetAll}
          className="-my-1 shrink-0 cursor-pointer rounded-md px-1.5 py-1 font-semibold text-cyan-700 outline-none transition-colors duration-micro hover:bg-cyan-50 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-cyan-100 motion-reduce:transition-none dark:text-cyan-300 dark:hover:bg-cyan-400/10 dark:active:bg-cyan-400/20"
        >
          Reset to Desktop
        </button>
      ) : null}
    </div>
  );
}
