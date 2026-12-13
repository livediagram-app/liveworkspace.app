'use client';

// A Drive wait screen (liveworkspace/docs/specs/005-drive/drive.md "The wait screens", Work Tracker 1777, "The
// handshake"): a picture across the card's top in the welcome stage's style, the heading and one status line, then
// the checklist of the real steps. The pages say where they are (lib/drive/progress.ts); this draws it. The picture is
// laid out in pixels from the card's measured width, an SVG of links under the discs and prisms.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { PLATFORM_SITE, siteOfApp, type AppName } from '@liveworkspace/sites';
import {
  DRIVE_SLOW_STEP_MS,
  stepStates,
  type DriveStep,
  type Look,
  type StepState,
  type WaitAt,
} from '@/lib/drive/progress';

/** True once the step named `running` has run for 8 s; false for null (nothing running) or once it moves on. */
export function useSlow(running: string | null): boolean {
  const [slowFor, setSlowFor] = useState<string | null>(null);
  useEffect(() => {
    if (running === null) return;
    const timer = setTimeout(() => setSlowFor(running), DRIVE_SLOW_STEP_MS);
    return () => clearTimeout(timer);
  }, [running]);
  return running !== null && slowFor === running;
}

/** What the picture shows: the connect's three parties, or a file travelling from Drive into its app (`app` null
 *  until the answer names it). */
export type DriveScene = { kind: 'connect' } | { kind: 'file'; app: AppName | null; copy: boolean };

// Each state keys its own heading, so a new one takes focus, as the other Drive cards do.
const focusOnMount = (el: HTMLHeadingElement | null) => el?.focus();

export function DriveWait({
  scene,
  steps,
  where,
  title,
  body,
  actions,
}: {
  scene: DriveScene;
  steps: readonly DriveStep[];
  where: WaitAt;
  title: string;
  body: string;
  actions?: ReactNode;
}) {
  const states = stepStates(steps.length, where);
  const slow = where.status === 'slow';
  return (
    <div
      className="flex flex-1 flex-col"
      data-drive-page={`wait-${scene.kind === 'connect' ? 'connect' : scene.copy ? 'import' : 'open'}`}
      data-drive-status={where.status}
      data-drive-step={where.at}
    >
      <DriveStage scene={scene} where={where} />
      <div className="px-6 pt-6 sm:px-7 sm:pt-7 sm:text-center">
        <h1
          key={title}
          ref={focusOnMount}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-balance text-slate-900 focus:outline-none dark:text-white"
        >
          {title}
        </h1>
        <p
          role="status"
          aria-live="polite"
          className={`mt-2 text-pretty ${slow ? 'text-amber-700 dark:text-amber-400' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {slow ? <ClockIcon className="mr-1.5 inline-block size-4 align-[-3px]" /> : null}
          {body}
        </p>
        <ol className="mt-6 flex flex-col gap-2 sm:mx-auto sm:mt-7 sm:max-w-[380px]">
          {steps.map((step, i) => (
            <StepRow
              key={step.key}
              step={step}
              state={states[i]!}
              last={i === steps.length - 1}
              lineLit={i < where.at}
            />
          ))}
        </ol>
      </div>
      {actions ? (
        <div className="sticky bottom-0 mt-auto flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:static sm:mt-7 sm:flex-row-reverse sm:justify-center sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-900 sm:dark:bg-transparent">
          {actions}
        </div>
      ) : (
        <div className="h-8 sm:hidden" />
      )}
    </div>
  );
}

// ---------- The checklist -----------------------------------------------------------------------------------------

function StepRow({
  step,
  state,
  last,
  lineLit,
}: {
  step: DriveStep;
  state: StepState;
  last: boolean;
  lineLit: boolean;
}) {
  const name = state === 'leaving' && step.leaving ? step.leaving : step.name;
  const strong = state !== 'done' && state !== 'next';
  return (
    <li
      className="relative flex min-h-9 items-center gap-3 py-0.5"
      aria-current={state === 'now' || state === 'slow' ? 'step' : undefined}
      data-step-state={state}
    >
      {last ? null : (
        <span
          aria-hidden="true"
          className={`absolute top-[30px] -bottom-2.5 left-[11px] w-0.5 rounded-sm ${lineLit ? 'bg-sky-600 dark:bg-sky-400' : 'bg-slate-200 dark:bg-slate-800'}`}
        />
      )}
      <span className="flex-none">
        <StepMark state={state} />
      </span>
      <span
        data-step-name={name}
        className={`flex-1 text-left text-[15px] leading-5 ${strong ? 'font-semibold' : 'font-medium'} ${state === 'next' ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}
      >
        {name}
        <span className="sr-only">{SR_STATE[state]}</span>
      </span>
      {state === 'slow' ? (
        <span className="text-sm font-semibold whitespace-nowrap text-amber-700 dark:text-amber-400">
          Taking a while
        </span>
      ) : state === 'fail' ? (
        <span className="text-sm font-semibold whitespace-nowrap text-rose-700 dark:text-rose-400">
          Didn’t work
        </span>
      ) : null}
    </li>
  );
}

// What a screen reader hears after each step's name, since the marks are pictures.
const SR_STATE: Record<StepState, string> = {
  done: ', done',
  leaving: ', now',
  now: ', in progress',
  slow: '',
  fail: '',
  next: ', to come',
};

function StepMark({ state }: { state: StepState }) {
  switch (state) {
    case 'done':
    case 'leaving':
      return (
        <span className="flex size-6 items-center justify-center rounded-full bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950">
          <CheckIcon className="size-3.5" />
        </span>
      );
    case 'now':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="block size-6 animate-spin [animation-duration:1.4s] motion-reduce:animate-none"
        >
          <circle
            cx="12"
            cy="12"
            r="9.5"
            fill="none"
            strokeWidth="2.5"
            className="stroke-slate-200 dark:stroke-slate-700"
          />
          <path
            d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-sky-600 dark:stroke-sky-400"
          />
        </svg>
      );
    case 'slow':
      return (
        <span className="flex size-6 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-[1.5px] ring-amber-700 ring-inset dark:bg-amber-400/10 dark:text-amber-400 dark:ring-amber-400">
          <ClockIcon className="size-3.5" />
        </span>
      );
    case 'fail':
      return (
        <span className="flex size-6 items-center justify-center rounded-full bg-rose-700 text-white dark:bg-rose-400 dark:text-slate-950">
          <CrossIcon className="size-3" />
        </span>
      );
    case 'next':
      return (
        <span className="block size-6 rounded-full border-2 border-slate-300 dark:border-slate-700" />
      );
  }
}

// ---------- The picture -------------------------------------------------------------------------------------------

// Below this width the picture draws its phone sizes.
const NARROW = 440;

/** The stage's width, measured before paint and followed as the card resizes. */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(500);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setWidth(w);
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function DriveStage({ scene, where }: { scene: DriveScene; where: WaitAt }) {
  const [ref, W] = useWidth();
  const narrow = W < NARROW;
  const H = narrow ? 200 : 188;
  const tint = scene.kind === 'file' && scene.app ? siteOfApp(scene.app).accent : null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative overflow-hidden bg-slate-50 sm:rounded-[18px] dark:bg-slate-950"
      style={{ height: H }}
    >
      <Glow tint={tint} />
      {scene.kind === 'connect' ? (
        <ConnectScene W={W} H={H} narrow={narrow} where={where} />
      ) : (
        <FileScene W={W} H={H} narrow={narrow} where={where} scene={scene} />
      )}
    </div>
  );
}

/** The stage's soft light: sky by day and violet by night, as the welcome's; the app's colour once it is known. */
function Glow({ tint }: { tint: string | null }) {
  const mix = (colour: string, pct: number) => `color-mix(in srgb, ${colour} ${pct}%, transparent)`;
  const light = tint ?? '#0ea5e9';
  const dark = tint ?? '#8b5cf6';
  return (
    <>
      <span
        className="absolute inset-0 dark:hidden"
        style={{
          background: `radial-gradient(60% 70% at 50% 35%, ${mix(light, 14)}, transparent 70%), radial-gradient(40% 50% at 88% 95%, ${mix(light, 8)}, transparent 70%)`,
        }}
      />
      <span
        className="absolute inset-0 hidden dark:block"
        style={{
          background: `radial-gradient(60% 70% at 50% 35%, ${mix(dark, 26)}, transparent 70%), radial-gradient(40% 50% at 8% 95%, ${mix(dark, 14)}, transparent 70%)`,
        }}
      />
    </>
  );
}

/** How a link or disc looks from the screen's status, for the step running. */
const running = (where: WaitAt): Look =>
  where.status === 'run' ? 'now' : where.status === 'done' ? 'done' : where.status;

function ConnectScene({
  W,
  H,
  narrow,
  where,
}: {
  W: number;
  H: number;
  narrow: boolean;
  where: WaitAt;
}) {
  // liveworkspace's prism, Google between, Drive at the far end. The first link runs while the link is made and
  // Google is open, and lights once Google answers; the second runs while the connection is saved.
  const cy = H / 2 + 4;
  const xs = [W * 0.17, W * 0.5, W * 0.83] as const;
  const ps = narrow ? 64 : 84;
  const ss = narrow ? 52 : 60;
  const gs = narrow ? 44 : 50;
  const first: Look = where.at >= 2 ? 'done' : running(where);
  const second: Look = where.at < 2 ? 'next' : where.at === 2 ? running(where) : 'done';
  const google: Look = where.at >= 2 ? 'done' : where.at === 1 ? running(where) : 'next';
  const drive: Look = where.at >= 3 ? 'done' : where.at === 2 ? running(where) : 'next';
  return (
    <>
      <Links W={W} H={H}>
        <Link x0={xs[0] + ps * 0.42} x1={xs[1] - gs / 2 - 6} y={cy} bow={18} look={first} />
        <Link x0={xs[1] + gs / 2 + 6} x1={xs[2] - ss / 2 - 6} y={cy} bow={18} look={second} />
      </Links>
      <Halo x={xs[0]} y={cy} r={ps * 1.1} colour="#64748b" />
      <At x={xs[0]} y={cy - 4} size={ps}>
        <Prism app={null} size={ps} />
      </At>
      <At x={xs[1]} y={cy} size={gs + 14}>
        <Disc look={google} size={gs} glyph={<GoogleLogo size={gs * 0.46} />} />
      </At>
      {drive === 'done' ? <Halo x={xs[2]} y={cy} r={ss * 1.3} colour="#0ea5e9" /> : null}
      <At x={xs[2]} y={cy} size={ss + 14}>
        <Disc look={drive} size={ss} glyph={<DriveLogo size={ss * 0.46} />} />
      </At>
    </>
  );
}

function FileScene({
  W,
  H,
  narrow,
  where,
  scene,
}: {
  W: number;
  H: number;
  narrow: boolean;
  where: WaitAt;
  scene: Extract<DriveScene, { kind: 'file' }>;
}) {
  // Drive on the left, the file travelling the link into the app's prism (the platform's slate until the answer
  // names the app). Opening runs the link while the file is read; importing, while the copy is made.
  const cy = H / 2 + 4;
  const x0 = W * 0.2;
  const x1 = W * 0.8;
  const ps = narrow ? 68 : 88;
  const ss = narrow ? 54 : 62;
  const fs = narrow ? 30 : 36;
  const bow = 26;
  const reading = !scene.copy && where.at === 0;
  const copying = scene.copy && where.at === 1;
  const link: Look = reading || copying ? running(where) : 'done';
  const drive: Look = reading ? running(where) : 'done';
  const lx0 = x0 + ss / 2 + 6;
  const lx1 = x1 - ps * 0.42;
  // The curve's middle, where the file travels.
  const mid = { x: (lx0 + lx1) / 2, y: cy - bow / 2 };
  const colour = scene.app ? siteOfApp(scene.app).accent : PLATFORM_SITE.accent;
  return (
    <>
      <Links W={W} H={H}>
        <Link x0={lx0} x1={lx1} y={cy} bow={bow} look={link} />
      </Links>
      <Halo x={x1} y={cy} r={ps * 1.25} colour={colour} />
      <At x={x0} y={cy} size={ss + 14}>
        <Disc look={drive} size={ss} glyph={<DriveLogo size={ss * 0.46} />} />
      </At>
      <At x={x1} y={cy - 4} size={ps}>
        <Prism app={scene.app} size={ps} />
      </At>
      {where.status === 'done' ? (
        <At x={x1 + ps * 0.34} y={cy + ps * 0.3} size={fs} z={3}>
          <FileChip size={fs * 0.9} copy={scene.copy} colour={colour} />
        </At>
      ) : (
        <At x={mid.x} y={mid.y + (where.status === 'fail' ? 2 : 0)} size={fs} z={3}>
          <span className={where.status === 'fail' ? 'opacity-55' : undefined}>
            <FileChip size={fs} copy={scene.copy} colour={colour} />
          </span>
        </At>
      )}
    </>
  );
}

function At({
  x,
  y,
  size,
  z = 2,
  children,
}: {
  x: number;
  y: number;
  size: number;
  z?: number;
  children: ReactNode;
}) {
  return (
    <div
      className="absolute flex items-center justify-center"
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, zIndex: z }}
    >
      {children}
    </div>
  );
}

function Halo({ x, y, r, colour }: { x: number; y: number; r: number; colour: string }) {
  return (
    <span
      className="absolute rounded-full opacity-70 dark:opacity-100"
      style={{
        left: x - r,
        top: y - r,
        width: 2 * r,
        height: 2 * r,
        background: `radial-gradient(closest-side, color-mix(in srgb, ${colour} 26%, transparent), transparent)`,
      }}
    />
  );
}

/** The platform's slate prism (`app` null) or the app's, the compact mark as the welcome's stage draws it. */
function Prism({ app, size }: { app: AppName | null; size: number }) {
  return (
    <BrandMark
      app={app ?? 'livediagram'}
      accentColor={app ? undefined : PLATFORM_SITE.accent}
      variant="compact"
      className="block"
      style={{ width: size, height: size }}
    />
  );
}

function Links({ W, H, children }: { W: number; H: number; children: ReactNode }) {
  return (
    <svg
      className="absolute top-0 left-0 z-[1] overflow-visible"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
    >
      {children}
    </svg>
  );
}

/** One link: a lit beam once done, flowing dashes while it runs (amber and slower while slow), still rose dashes
 *  when it failed, faint dots before it is reached. */
function Link({
  x0,
  x1,
  y,
  bow,
  look,
}: {
  x0: number;
  x1: number;
  y: number;
  bow: number;
  look: Look;
}) {
  const d = `M${x0} ${y} Q${(x0 + x1) / 2} ${y - bow} ${x1} ${y}`;
  const faint = (
    <path
      d={d}
      fill="none"
      strokeWidth="2"
      strokeDasharray="2 8"
      strokeLinecap="round"
      className="stroke-slate-900/20 dark:stroke-white/20"
    />
  );
  switch (look) {
    case 'done':
      return (
        <g data-link="done">
          <path
            d={d}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className="stroke-sky-500/30 blur-[4px] dark:stroke-sky-400/30"
          />
          <path
            d={d}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-sky-500 dark:stroke-sky-400"
          />
        </g>
      );
    case 'now':
    case 'slow':
      return (
        <g data-link={look}>
          {faint}
          <path
            d={d}
            fill="none"
            strokeWidth="3"
            strokeDasharray="10 10"
            strokeLinecap="round"
            className={
              look === 'slow'
                ? 'dw-flow-slow stroke-amber-600/85 dark:stroke-amber-400/85'
                : 'dw-flow stroke-sky-500/85 dark:stroke-sky-400/85'
            }
          />
        </g>
      );
    case 'fail':
      return (
        <path
          data-link="fail"
          d={d}
          fill="none"
          strokeWidth="2.5"
          strokeDasharray="6 7"
          strokeLinecap="round"
          className="stroke-rose-600/70 dark:stroke-rose-400/70"
        />
      );
    case 'next':
      return <g data-link="next">{faint}</g>;
  }
}

/** A glass disc holding a logo: lit with a tick once its step is done, a breathing ring while it runs (amber, with a
 *  clock, while slow), a rose ring and a cross when it failed, faded before it is reached. */
function Disc({ look, size, glyph }: { look: Look; size: number; glyph: ReactNode }) {
  const ring = {
    done: 'shadow-[inset_0_0_0_2px_rgba(14,165,233,.7),0_0_36px_rgba(14,165,233,.4)] dark:shadow-[inset_0_0_0_2px_rgba(56,189,248,.75),0_0_44px_rgba(56,189,248,.4)]',
    fail: 'shadow-[inset_0_0_0_2px_rgba(225,29,72,.6),0_0_30px_rgba(225,29,72,.22)] dark:shadow-[inset_0_0_0_2px_rgba(251,113,133,.7),0_0_36px_rgba(251,113,133,.22)]',
    rest: 'shadow-[inset_0_0_0_1px_rgba(15,23,42,.1),0_12px_30px_-16px_rgba(15,23,42,.4)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,.14)]',
  };
  const shadow = look === 'done' ? ring.done : look === 'fail' ? ring.fail : ring.rest;
  return (
    <span
      data-disc={look}
      className={`relative flex items-center justify-center rounded-full bg-white dark:bg-slate-900 ${shadow} ${look === 'next' ? 'opacity-55' : ''}`}
      style={{ width: size, height: size }}
    >
      {glyph}
      {look === 'now' || look === 'slow' ? (
        <span
          className={`absolute -inset-[7px] rounded-full border-2 ${look === 'slow' ? 'dw-breathe-slow border-amber-600/60 dark:border-amber-400/60' : 'dw-breathe border-sky-500/55 dark:border-sky-400/55'}`}
        />
      ) : null}
      {look === 'done' ? (
        <Badge
          className="bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950"
          icon={<CheckIcon className="size-3" />}
        />
      ) : look === 'fail' ? (
        <Badge
          className="bg-rose-600 text-white dark:bg-rose-400 dark:text-slate-950"
          icon={<CrossIcon className="size-3" />}
        />
      ) : look === 'slow' ? (
        <Badge
          className="bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950"
          icon={<ClockIcon className="size-[13px]" />}
        />
      ) : null}
    </span>
  );
}

function Badge({ className, icon }: { className: string; icon: ReactNode }) {
  return (
    <span
      className={`absolute -top-1 -right-1 flex size-[22px] items-center justify-center rounded-full ring-[3px] ring-slate-50 dark:ring-slate-950 ${className}`}
    >
      {icon}
    </span>
  );
}

function FileChip({ size, copy, colour }: { size: number; copy: boolean; colour: string }) {
  return (
    <span
      className="flex items-center justify-center rounded-lg bg-white shadow-[inset_0_0_0_1px_rgba(15,23,42,.12),0_10px_24px_-12px_rgba(15,23,42,.45)] dark:bg-slate-900 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,.18)]"
      style={{ width: size * 0.82, height: size, color: colour }}
    >
      {copy ? (
        <CopyIcon style={{ width: size * 0.5, height: size * 0.5 }} />
      ) : (
        <FileIcon style={{ width: size * 0.52, height: size * 0.52 }} />
      )}
    </span>
  );
}

// ---------- Glyphs ------------------------------------------------------------------------------------------------

type IconProps = { className?: string; style?: React.CSSProperties };

function Line({ d, width = 2, ...props }: IconProps & { d: ReactNode; width?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`block ${props.className ?? ''}`}
      style={props.style}
    >
      {d}
    </svg>
  );
}

const CheckIcon = (p: IconProps) => <Line {...p} width={2.6} d={<path d="M20 6 9 17l-5-5" />} />;
const CrossIcon = (p: IconProps) => (
  <Line {...p} width={2.6} d={<path d="M18 6 6 18M6 6l12 12" />} />
);
const ClockIcon = (p: IconProps) => (
  <Line
    {...p}
    width={2.2}
    d={
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    }
  />
);
const FileIcon = (p: IconProps) => (
  <Line
    {...p}
    d={
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
      </>
    }
  />
);
const CopyIcon = (p: IconProps) => (
  <Line
    {...p}
    d={
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </>
    }
  />
);

function DriveLogo({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="block">
      <path d="M8.2 3 2 13.6l3.8 6.4L12 9.4z" fill="#0f9d58" />
      <path d="M8.2 3h7.6L22 13.6h-7.6z" fill="#f4b400" />
      <path d="M22 13.6 18.2 20H5.8l3.8-6.4z" fill="#4285f4" />
    </svg>
  );
}

function GoogleLogo({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="block">
      <path
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"
        fill="#4285f4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"
        fill="#34a853"
      />
      <path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z" fill="#fbbc05" />
      <path
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.8 9.4 6 12 6z"
        fill="#ea4335"
      />
    </svg>
  );
}
