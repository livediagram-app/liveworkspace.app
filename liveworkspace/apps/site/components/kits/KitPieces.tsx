'use client';

// Set It Up's pieces (liveworkspace/docs/specs/010-site/site.md "Start a Project", "The pieces"): the kit's parts
// grouped by app, in the kit's order, each app one row that is itself the house switch (SwitchRow) for all of its
// pieces, an app with more than one listing each under it with its own. A piece turned off fades back; a Site names
// the pieces it shows that are on. Two across from sm, an odd last group spanning both; the rows rise in one after
// another as the step opens (motion-safe).
import { BrandMark } from '@liveworkspace/brand';
import type { App, Kit, KitPart } from '@liveworkspace/index-client';
import { SwitchRow } from '@liveworkspace/ui';
import { appName, partLine, showsLine } from './kit-words';

/** The kit's parts by app, in the kit's order. */
export function piecesByApp(kit: Kit): { app: App; parts: KitPart[] }[] {
  const groups: { app: App; parts: KitPart[] }[] = [];
  for (const part of kit.parts) {
    const group = groups.find((g) => g.app === part.app);
    if (group) group.parts.push(part);
    else groups.push({ app: part.app, parts: [part] });
  }
  return groups;
}

// On reads as on at a glance, in light and dark alike: the site's brand ramp is slate, which an off track also is.
const ON_COLOUR = '#10b981';

const ROW =
  'flex w-full items-start justify-between gap-4 rounded-xl px-4 py-3.5 text-left transition-[background-color,opacity] duration-micro hover:bg-slate-50 motion-reduce:transition-none dark:hover:bg-slate-800/60';

function PieceWords({
  part,
  kit,
  on,
  chosen,
}: {
  part: KitPart;
  kit: Kit;
  on: boolean;
  chosen: readonly KitPart[];
}) {
  const shows = on ? showsLine(part, kit, chosen) : null;
  return (
    <span
      className={`flex min-w-0 flex-col gap-0.5 transition-opacity duration-short motion-reduce:transition-none ${on ? '' : 'opacity-45'}`}
    >
      <span className="text-sm font-semibold text-slate-900 dark:text-white">{part.name}</span>
      <span className="text-xs text-slate-600 dark:text-slate-400">{partLine(part.app)}</span>
      <span className="mt-1 text-sm text-slate-700 dark:text-slate-300">{part.summary}</span>
      {shows ? (
        <span
          data-kit-shows=""
          className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300"
        >
          {shows}
        </span>
      ) : null}
    </span>
  );
}

export function KitPieces({
  kit,
  off,
  onOff,
}: {
  kit: Kit;
  // The slots turned off.
  off: ReadonlySet<string>;
  onOff: (off: Set<string>) => void;
}) {
  const groups = piecesByApp(kit);
  const chosen = kit.parts.filter((p) => !off.has(p.slot));
  const set = (slots: readonly string[], on: boolean) => {
    const next = new Set(off);
    for (const slot of slots) {
      if (on) next.delete(slot);
      else next.add(slot);
    }
    onOff(next);
  };
  return (
    <div role="group" aria-label="Pieces" className="grid gap-3 sm:grid-cols-2">
      {groups.map((group, i) => {
        const on = group.parts.some((p) => !off.has(p.slot));
        const single = group.parts.length === 1 ? group.parts[0]! : null;
        return (
          <div
            key={group.app}
            data-kit-piece={group.app}
            data-on={on || undefined}
            className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-short motion-safe:animate-[row-in_260ms_cubic-bezier(.16,1,.3,1)_both] motion-reduce:transition-none dark:bg-slate-900 ${
              on
                ? 'border-slate-200 dark:border-slate-700'
                : 'border-slate-200/70 dark:border-slate-800'
            } ${groups.length % 2 === 1 && i === groups.length - 1 ? 'sm:col-span-2' : ''}`}
            style={{ animationDelay: `${i * 45}ms` }}
          >
            <SwitchRow
              checked={on}
              onColor={ON_COLOUR}
              size="md"
              onChange={(next) =>
                set(
                  group.parts.map((p) => p.slot),
                  next,
                )
              }
              layout={ROW}
            >
              <span className="flex min-w-0 items-start gap-3">
                <span
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-slate-100 transition-opacity duration-short motion-reduce:transition-none dark:bg-slate-800 ${on ? '' : 'opacity-45 grayscale'}`}
                >
                  <BrandMark app={group.app} className="size-5" />
                </span>
                {single ? (
                  <PieceWords part={single} kit={kit} on={on} chosen={chosen} />
                ) : (
                  <span className={`flex flex-col ${on ? '' : 'opacity-45'}`}>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {appName(group.app)}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {group.parts.map((p) => p.name).join(', ')}
                    </span>
                  </span>
                )}
              </span>
            </SwitchRow>
            {single
              ? null
              : group.parts.map((part) => (
                  <div key={part.slot} className="border-t border-slate-100 dark:border-slate-700">
                    <SwitchRow
                      checked={!off.has(part.slot)}
                      onColor={ON_COLOUR}
                      onChange={(next) => set([part.slot], next)}
                      layout={`${ROW} pl-16`}
                    >
                      <PieceWords part={part} kit={kit} on={!off.has(part.slot)} chosen={chosen} />
                    </SwitchRow>
                  </div>
                ))}
          </div>
        );
      })}
    </div>
  );
}
