import { BrandMark } from '@liveworkspace/brand';
import { Banner } from '@livepeople/ui/scene/banner';
import { AppWindow, CARD, INK, LINE, Scene, SOFT } from '@livepeople/ui/scene/kit';

export const CONNECTED = [
  { app: 'livediagram', name: 'Career Map Workshop' },
  { app: 'liveplanner', name: 'Phase Two Plan' },
  { app: 'livedocuments', name: 'Staff Engineer Expectations' },
] as const;

export function ConnectedFile({ app, name }: (typeof CONNECTED)[number]) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2 dark:bg-slate-900 ${LINE}`}
    >
      <BrandMark app={app} className="size-5 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className={`truncate text-[13px] font-medium ${INK}`}>{name}</p>
        <p className={`text-[11px] ${SOFT}`}>{app}</p>
      </div>
    </div>
  );
}

const NOTES = [
  {
    title: 'Energised By',
    tint: 'bg-emerald-200 dark:bg-emerald-900',
    notes: ['Leading a project', 'Clear goals'],
  },
  {
    title: 'Drained By',
    tint: 'bg-amber-200 dark:bg-amber-900',
    notes: ['Two projects at once', 'Night pages'],
  },
  {
    title: 'Next Year',
    tint: 'bg-sky-200 dark:bg-sky-900',
    notes: ['Lead two teams', 'Speak at a meetup'],
  },
];

export function FilesScene() {
  const [board, ...rest] = CONNECTED;
  return (
    <Scene label="Priya’s Files: a career map from livediagram open on the page, with a plan from liveplanner and a document from livedocuments beside it">
      <AppWindow tab="Files">
        <div className="space-y-3 p-3 @lg:p-4">
          <Banner />
          <div className={`space-y-3 p-4 ${CARD}`}>
            <ConnectedFile {...board} />
            <div className="grid grid-cols-3 gap-2">
              {NOTES.map(({ title, tint, notes }) => (
                <div
                  key={title}
                  className="min-w-0 space-y-2 rounded-lg border border-dashed border-slate-300 p-2 dark:border-slate-600"
                >
                  <p className={`truncate text-xs font-semibold ${INK}`}>{title}</p>
                  {notes.map((note) => (
                    <p key={note} className={`rounded p-2 text-[11px] ${INK} ${tint}`}>
                      {note}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 @md:grid-cols-2">
            {rest.map((file) => (
              <ConnectedFile key={file.name} {...file} />
            ))}
          </div>
        </div>
      </AppWindow>
    </Scene>
  );
}
