import type { CSSProperties } from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import type { BlogPicture } from '@/lib/blog/types';

// A guide's picture (liveworkspace/docs/specs/010-site/site.md "The Blog", Pictures): the retrospective's board drawn
// in the page itself, or a still of the app at work (public/blog/, 730x384 WebP) set into its app's tinted ground.
// Both are 16:9 and sized in container units, so they scale with their card and keep their shape on every width.
// The lead guide's picture loads at once; every other is lazy (`eager`).

// The ground behind a still, by its app: its 200 in light, its deep 900 in dark.
const GROUND: Record<BrandApp, string> = {
  livediagram: 'bg-sky-200 dark:bg-sky-900',
  liveplanner: 'bg-violet-200 dark:bg-violet-950',
  livedocuments: 'bg-amber-200 dark:bg-amber-900',
  livedesign: 'bg-rose-200 dark:bg-rose-900',
  livehuddle: 'bg-emerald-200 dark:bg-emerald-900',
  liveknowledge: 'bg-lime-200 dark:bg-lime-900',
  livesites: 'bg-cyan-200 dark:bg-cyan-900',
  livepeople: 'bg-yellow-200 dark:bg-yellow-900',
};

const FRAME = 'relative aspect-video w-full overflow-hidden [container-type:inline-size]';

export function GuideArt({
  picture,
  eager = false,
  className = '',
}: {
  picture: BlogPicture;
  eager?: boolean;
  className?: string;
}) {
  if (picture.kind === 'retro') return <RetroBoard label={picture.alt} className={className} />;
  return (
    <div
      role="img"
      aria-label={picture.alt}
      className={`${FRAME} ${GROUND[picture.tint]} ${className}`}
    >
      <img
        src={`/blog/${picture.src}`}
        alt=""
        width={730}
        height={384}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : undefined}
        className="absolute top-[7cqw] left-[8cqw] w-[100cqw] max-w-none rounded-[1.6cqw] shadow-[0_2cqw_5cqw_rgb(15_23_42/0.22)] dark:brightness-[.88]"
      />
      {picture.prompt ? (
        <span className="absolute bottom-[5cqw] left-[4cqw] max-w-[62cqw] rounded-[2.4cqw_2.4cqw_2.4cqw_0.6cqw] bg-violet-950 px-[3cqw] py-[2.4cqw] text-[3cqw] leading-[1.35] font-medium text-white shadow-[0_1.5cqw_4cqw_rgb(46_16_101/0.35)]">
          {picture.prompt}
        </span>
      ) : null}
    </div>
  );
}

// The retrospective, drawn: Went Well and To Improve notes, the most voted one ringed, and the card it became.
const NOTE =
  'absolute w-[19cqw] rounded-[0.8cqw] p-[1.7cqw] text-[2.15cqw] leading-[1.3] font-medium text-slate-900 shadow-[0_0.5cqw_1.4cqw_rgb(15_23_42/0.12)]';
const LABEL = 'absolute text-[2.3cqw] font-bold text-sky-900 dark:text-sky-200';
const at = (left: number, top: number): CSSProperties => ({
  left: `${left}cqw`,
  top: `${top}cqw`,
});

function RetroBoard({ label, className }: { label: string; className: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`${FRAME} bg-sky-100 bg-[radial-gradient(#bae6fd_1.5px,transparent_1.5px)] bg-size-[22px_22px] dark:bg-[#0c2d44] dark:bg-[radial-gradient(#164e70_1.5px,transparent_1.5px)] ${className}`}
    >
      <div className="absolute inset-[5cqw_0_0_0] dark:brightness-[.88]">
        <span className={LABEL} style={at(6, 6)}>
          Went Well
        </span>
        <span className={LABEL} style={at(28, 6)}>
          To Improve
        </span>
        <span className={`${NOTE} bg-green-200`} style={at(6, 11)}>
          Pairing on the checkout bug
        </span>
        <span className={`${NOTE} bg-green-200`} style={at(6, 21.5)}>
          Demo ran to time
        </span>
        <span className={`${NOTE} bg-green-200`} style={at(6, 32)}>
          New starters shipped in week one
        </span>
        <span className={`${NOTE} bg-amber-200`} style={at(28, 11)}>
          Reviews waited two days
        </span>
        <span
          className={`${NOTE} bg-amber-200 outline-[0.4cqw] outline-offset-[0.5cqw] outline-sky-600 outline-solid`}
          style={at(28, 23.5)}
        >
          Release notes left to the last hour
          <span className="absolute -top-[1.8cqw] -right-[1.6cqw] grid h-[4cqw] min-w-[4cqw] place-items-center rounded-full bg-sky-700 text-[2cqw] font-bold text-white">
            <span className="text-optical-centre">6</span>
          </span>
        </span>
        <svg
          aria-hidden
          viewBox="0 0 100 50"
          preserveAspectRatio="none"
          className="absolute h-[6cqw] w-[9cqw]"
          style={at(48.5, 24)}
        >
          <path
            d="M0 25H92M78 5 96 25 78 45"
            fill="none"
            stroke="#6d28d9"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          className="absolute flex w-[35cqw] flex-col gap-[1.5cqw] rounded-[1.6cqw] border border-violet-200 bg-white p-[2.6cqw] text-slate-900 shadow-[0_1.6cqw_4cqw_rgb(76_29_149/0.16)]"
          style={at(59, 13)}
        >
          <span className="text-[2cqw] font-bold text-violet-700">Action</span>
          <span className="text-[3cqw] leading-[1.25] font-semibold">
            Draft release notes as each change merges
          </span>
          <span className="flex gap-[1.4cqw] text-[2.1cqw] text-slate-600">
            <span className="rounded-[0.8cqw] bg-violet-100 px-[1.2cqw] py-[0.5cqw] font-semibold text-violet-800">
              To Do
            </span>
            <span className="py-[0.5cqw]">Priya, Friday</span>
          </span>
        </span>
      </div>
    </div>
  );
}
