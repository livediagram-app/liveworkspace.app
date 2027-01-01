import { lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import {
  INK,
  LINE,
  Panel,
  Primary,
  Private,
  Quiet,
  Scene,
  SOFT,
  Someone,
} from '@livemanage/ui/scene/kit';

const WarnIcon = lucideGlyph(lucideTriangleAlert, 18);

const PEOPLE = [
  { who: 'tess', name: 'You', line: 'tess@example.com', role: 'Owner' },
  { who: 'owen', name: 'Owen Price', line: 'owen@example.com', role: 'Editor' },
  { who: 'ella', name: 'Ella Novak', line: 'ella@example.com', role: 'Viewer' },
] as const;

export function ShareWarning() {
  return (
    <div className="flex gap-3 rounded-xl bg-[#fdf5c4] p-3.5 text-[#4a3500] dark:bg-[#473607] dark:text-[#fdf5c4]">
      <WarnIcon className="mt-0.5 shrink-0" />
      <div className="text-[13px] leading-relaxed">
        <p className="font-semibold">Every record in this file becomes visible</p>
        <p>All 41 of them, to the 6 people in Storefront Leads.</p>
      </div>
    </div>
  );
}

export function SharingScene() {
  return (
    <Scene label="Before a file moves to a team, livemanage says that all 41 records become visible, and to whom. Below, who can open it now and in which role">
      <Panel title="Share Priya Nair" aside={<Private />}>
        <div className="space-y-4 p-5">
          <ShareWarning />
          <div className={`divide-y divide-slate-200 dark:divide-slate-700`}>
            {PEOPLE.map((p) => (
              <div key={p.name} className="flex items-center justify-between gap-3 py-3">
                <Someone who={p.who} name={p.name} line={p.line} />
                <span className={`text-[13px] font-medium ${SOFT}`}>{p.role}</span>
              </div>
            ))}
          </div>
          <p className={`rounded-xl border px-3.5 py-3 text-[13px] ${LINE} ${INK}`}>
            Anyone with a link still has to sign in, and has to be allowed in.
          </p>
        </div>
        <div className={`flex justify-end gap-2 border-t px-5 py-3 ${LINE}`}>
          <Quiet>Cancel</Quiet>
          <Primary>Move to Team</Primary>
        </div>
      </Panel>
    </Scene>
  );
}
