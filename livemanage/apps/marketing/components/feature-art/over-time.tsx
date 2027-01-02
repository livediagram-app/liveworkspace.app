import { BrandMark } from '@liveworkspace/brand';
import { GOLD_FILL, INK, LINE, SOFT, Theme, Verdict } from '@livemanage/ui/scene/kit';
import { BANNER } from '@livemanage/ui/scene/banner';
import { ConnectedFile, CONNECTED } from '../scene/files';
import { MoodLine } from '@livemanage/ui/scene/mood-line';
import { Portrait } from '@livemanage/ui/scene/Portrait';
import { RatingScale } from '../scene/review';
import { Lanes } from '../scene/year';
import { ArtFrame, Slip, Small, Strong } from './frame';

export function PeriodArt() {
  return (
    <ArtFrame>
      <div className="grid grid-cols-2 gap-2 text-center text-[13px] font-medium">
        {['Quarter', 'Half Year', 'Year', 'Custom'].map((p) => (
          <span
            key={p}
            className={`rounded-lg py-2.5 ${p === 'Half Year' ? GOLD_FILL : `border bg-white dark:bg-slate-900 ${LINE} ${INK}`}`}
          >
            {p}
          </span>
        ))}
      </div>
    </ArtFrame>
  );
}

export function PulledInArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        <Small>July to December</Small>
        {['Led the Checkout Migration', 'Coached Ella’s launch'].map((t) => (
          <div key={t} className="flex items-center justify-between gap-2">
            <p className={`truncate text-xs font-medium ${INK}`}>{t}</p>
            <Verdict good />
          </div>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function LastReviewArt() {
  return (
    <ArtFrame>
      <div className="grid grid-cols-2 gap-2">
        {[
          { when: 'January to June', rating: '3', name: 'On Track' },
          { when: 'July to December', rating: '4', name: 'Strong' },
        ].map((r, i) => (
          <Slip key={r.when} className={i ? 'ring-2 ring-[#f5c518]' : 'opacity-80'}>
            <p className={`text-3xl font-bold ${INK}`}>{r.rating}</p>
            <Strong>{r.name}</Strong>
            <Small>{r.when}</Small>
          </Slip>
        ))}
      </div>
    </ArtFrame>
  );
}

export function ScaleArt() {
  return (
    <ArtFrame>
      <Slip>
        <RatingScale picked={4} names={false} />
        <p className={`mt-2 text-center text-xs font-medium ${INK}`}>4, Strong</p>
      </Slip>
    </ArtFrame>
  );
}

export function LineArt() {
  return (
    <ArtFrame>
      <div className={`relative h-28 overflow-hidden rounded-xl ${BANNER}`}>
        <MoodLine tone="cream" faces={[3, 11, 17]} faceSize={22} className="absolute inset-3" />
      </div>
    </ArtFrame>
  );
}

export function LanesArt() {
  return (
    <ArtFrame>
      <Slip>
        <Lanes />
      </Slip>
    </ArtFrame>
  );
}

export function ThemesArt() {
  return (
    <ArtFrame>
      <div className="flex flex-wrap justify-center gap-2">
        {['Migration', 'Staff Path', 'On-Call', 'Mentoring', 'Design'].map((t) => (
          <Theme key={t}>{t}</Theme>
        ))}
      </div>
    </ArtFrame>
  );
}

export function FilesArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        {CONNECTED.slice(0, 2).map((file) => (
          <ConnectedFile key={file.name} {...file} />
        ))}
      </div>
    </ArtFrame>
  );
}

export function EveryoneArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        {(
          [
            ['priya', 'Introduce to design', '8 Jan'],
            ['owen', 'Book the course', '9 Jan'],
            ['ella', 'Share the rota', '14 Jan'],
          ] as const
        ).map(([who, what, due]) => (
          <div key={who} className="flex items-center gap-2.5">
            <Portrait who={who} className="size-6 shrink-0 rounded" />
            <p className={`min-w-0 flex-1 truncate text-xs ${INK}`}>{what}</p>
            <span className={`shrink-0 text-xs ${SOFT}`}>{due}</span>
          </div>
        ))}
      </Slip>
    </ArtFrame>
  );
}

export function LiveFileArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Strong>{CONNECTED[1].name}</Strong>
          <Small>Changed just now</Small>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[3, 2, 1].map((cards) => (
            <div
              key={cards}
              className="space-y-1.5 rounded-md bg-slate-100 p-1.5 dark:bg-slate-800"
            >
              {Array.from({ length: cards }, (_, i) => (
                <span
                  key={i}
                  className={`block h-3.5 rounded border bg-white dark:bg-slate-700 ${LINE}`}
                />
              ))}
            </div>
          ))}
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function NewFileArt() {
  return (
    <ArtFrame>
      <div className="flex justify-center gap-3">
        {CONNECTED.map(({ app }) => (
          <Slip key={app} className="!p-4">
            <BrandMark app={app} className="size-8" />
          </Slip>
        ))}
      </div>
    </ArtFrame>
  );
}
