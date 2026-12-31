import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { CONNECTED, ConnectedFile } from '../scene/dashboard';
import { PAPER } from '@livepeople/ui/scene/kit';
import { Portrait } from '@livepeople/ui/scene/Portrait';

/** Files from the other apps, joined to a person. The app reads each with the viewer's own access. */
export function OtherApps() {
  return (
    <section
      aria-labelledby="other-apps-title"
      className="border-t border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <div className="min-w-0 text-center lg:text-left">
          <p className={EYEBROW}>Your other apps</p>
          <h2
            id="other-apps-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            The work you do together, next to the notes
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
            The career map you drew, the plan they are leading, the document that says what the next
            step looks like. Connect any file from liveworkspace’s other apps to a person. Whoever
            looks sees it with their own access, so sharing a person never opens a file by accident.
          </p>
        </div>
        <div
          aria-hidden
          className={`min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-10 dark:border-slate-700 ${PAPER}`}
        >
          <div className="mx-auto flex max-w-md items-center">
            <Portrait who="priya" className="size-20 shrink-0 rounded-2xl ring-4 ring-[#f5c518]" />
            <svg
              viewBox="0 0 60 200"
              preserveAspectRatio="none"
              className="h-48 w-12 shrink-0 stroke-[#c79300] sm:w-16 dark:stroke-[#f5c518]"
              fill="none"
              strokeWidth={2}
            >
              {[34, 100, 166].map((y) => (
                <path
                  key={y}
                  d={`M0 100C30 100 30 ${y} 60 ${y}`}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <div className="min-w-0 flex-1 space-y-4">
              {CONNECTED.map((file) => (
                <ConnectedFile key={file.name} {...file} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
