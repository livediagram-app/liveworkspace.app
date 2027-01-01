'use client';

// The Files tab (livepeople/docs/specs/007-editor/screens.md "Files"): the files connected to this person, live.
import { BRAND_APPS, BrandMark } from '@liveworkspace/brand';
import type { ReactNode } from 'react';
import { SlimBanner, ViewTitle } from './Banner';
import { Press, Quiet } from './bits';
import { firstName, useCan, usePersonPage } from './context';
import { FileEmbed } from './FileEmbed';
import * as Icon from './icons';
import { Sample } from './Sample';
import { useBand } from './useBand';

const LINE = 'h-2 rounded-full bg-edge';
const TILE = 'rounded-lg border border-edge bg-card';

/** Made-up files, drawn: there is no real one to open. */
const EXAMPLES: readonly {
  app: 'liveplanner' | 'livedocuments' | 'livediagram';
  title: string;
  inside: ReactNode;
}[] = [
  {
    app: 'liveplanner',
    title: 'Mobile App Launch',
    inside: (
      <div className="grid h-full grid-cols-3 gap-3">
        {[3, 2, 1].map((cards) => (
          <div key={cards} className="flex flex-col gap-2">
            <div className={`${LINE} w-1/2`} />
            {Array.from({ length: cards }, (_, n) => (
              <div key={n} className={`${TILE} flex flex-col gap-1.5 p-2.5`}>
                <div className={LINE} />
                <div className={`${LINE} w-2/3`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ),
  },
  {
    app: 'livedocuments',
    title: 'Growing Into a Lead',
    inside: (
      <div className={`${TILE} mx-auto flex h-full max-w-72 flex-col gap-2.5 p-5`}>
        <div className="h-3.5 w-3/5 rounded-full bg-own-fill" />
        <div className={LINE} />
        <div className={LINE} />
        <div className={`${LINE} w-4/5`} />
        <div className={`${LINE} mt-2`} />
        <div className={`${LINE} w-2/3`} />
      </div>
    ),
  },
  {
    app: 'livediagram',
    title: 'Who They Work With',
    inside: (
      <div className="flex h-full flex-col items-center justify-center">
        <div className={`${TILE} h-10 w-28 !border-own-edge !bg-own-tint`} />
        <div className="h-5 w-0.5 bg-edge" />
        <div className="h-0.5 w-3/5 bg-edge" />
        <div className="flex w-full justify-around">
          {[0, 1, 2].map((n) => (
            <div key={n} className="flex flex-col items-center">
              <div className="h-5 w-0.5 bg-edge" />
              <div className={`${TILE} h-10 w-20`} />
            </div>
          ))}
        </div>
      </div>
    ),
  },
];

const ExampleFiles = () => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
    {EXAMPLES.map(({ app, title, inside }) => (
      <div
        key={app}
        className="flex h-72 min-w-0 flex-col overflow-hidden rounded-[14px] border border-edge bg-card shadow-card"
      >
        <div className="flex items-center gap-3 border-b border-edge px-4 py-2.5">
          <BrandMark app={app} className="size-8 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">{title}</p>
            <p className="text-[13px] font-semibold text-ink">
              <span className={BRAND_APPS[app].liveClass}>live</span>
              {BRAND_APPS[app].word}
            </p>
          </div>
        </div>
        <div className="min-h-0 flex-1 bg-inner p-4">{inside}</div>
      </div>
    ))}
  </div>
);

export function FilesView() {
  const phone = useBand() === 'phone';
  const { person, open } = usePersonPage();
  const can = useCan();
  const files = person.files.toReversed();
  return (
    <>
      <SlimBanner />
      <div className="flex flex-1 flex-col gap-4 px-6 pt-4 pb-10 max-sm:p-4 min-[2260px]:px-10">
        <ViewTitle title={`${firstName(person.name)}’s Files`}>
          {can('edit') ? (
            <>
              <Press
                look="plain"
                className={phone ? 'flex-1' : ''}
                onClick={() => open({ kind: 'connect' })}
              >
                <Icon.Link />
                Connect File
              </Press>
              <Press
                look="own"
                className={`!min-h-11 ${phone ? 'flex-1' : ''}`}
                onClick={() => open({ kind: 'create-file' })}
              >
                <Icon.Plus />
                Create New File
              </Press>
            </>
          ) : null}
        </ViewTitle>
        {files.length ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(460px,100%),1fr))] gap-4">
            {files.map((file) => (
              <FileEmbed key={file.id} file={file} height={phone ? 300 : 440} />
            ))}
          </div>
        ) : can('edit') ? (
          <Sample until="It goes when you connect a file. Connecting one shares nothing.">
            <ExampleFiles />
          </Sample>
        ) : (
          <Quiet>{`No files are connected to ${firstName(person.name)}.`}</Quiet>
        )}
      </div>
    </>
  );
}
