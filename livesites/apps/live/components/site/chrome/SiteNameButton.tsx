'use client';
// The site's name beside the logo at the top left (docs/specs/004-interface-design/site-editor.md "The chrome"), where
// the tab bar used to carry it. An Editor's press renames it (the Explorer opens on the name, as Rename Site in the
// palette does); anyone else reads it.
import { HoverCard } from '@livesites/ui';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';

export function SiteNameButton() {
  const ctx = useOptionalEditorContext();
  if (!ctx) return null;
  const name = ctx.designName;
  const canRename = ctx.can.level === 'edit' && !ctx.isReadOnly;
  const text = (
    <span className="block max-w-full truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
      {name}
    </span>
  );
  if (!canRename)
    return (
      <span data-site-name="" className="flex min-w-0 px-1.5">
        {text}
      </span>
    );
  return (
    <HoverCard
      title="Rename Site"
      description="The site's name, in your files and on the browser tab."
    >
      <button
        type="button"
        data-site-name=""
        onClick={() => ctx.requestRenameDesign()}
        className="flex h-9 min-w-0 max-w-[11rem] cursor-pointer items-center rounded-md px-1.5 outline-none transition-colors duration-micro hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 motion-reduce:transition-none dark:hover:bg-slate-800 dark:active:bg-slate-700"
      >
        {text}
      </button>
    </HoverCard>
  );
}
