'use client';

// Assistant and CLI: a chat and a terminal either side of the prism (stacked, legible, on the phone). Part of the
// welcome's stage (../art.tsx).

import type { BrandApp } from '@liveworkspace/brand';
import { SparkIcon } from '../icons';
import { appGlow, At, Beams, Halo, Prism, type BeamSpec } from '../stage-parts';
import { type ArtState, W, H, CX, CY, word, Frame } from './frame';

const MCP_APPS: readonly BrandApp[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
  'livesites',
  'livemanage',
];
// Where each stands under the prism: a row centred on it, however many there are.
const appX = (k: number) => CX + (k - (MCP_APPS.length - 1) / 2) * 60;

function ChatCard({ ok, compact }: { ok: boolean; compact: boolean }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.08),0_24px_64px_-24px_rgba(15,23,42,0.35)] dark:bg-[#151a24] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_30px_80px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex h-[38px] shrink-0 items-center gap-2 border-b border-slate-900/[0.08] px-3.5 text-[13px] font-semibold text-slate-950 dark:border-white/[0.08] dark:text-slate-50">
        <span className="flex size-[22px] items-center justify-center rounded-[7px] bg-[#d97757] text-white">
          <SparkIcon size={14} strokeWidth={2} />
        </span>
        Your assistant
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <Prism app={null} size={14} />
          liveworkspace
        </span>
      </div>
      <div
        key={ok ? 'ok' : 'waiting'}
        className="flex flex-1 animate-fade-in flex-col gap-3 overflow-hidden p-3.5 text-[13px] leading-[1.45] text-slate-950 dark:text-slate-100"
      >
        {ok ? (
          <>
            <p className="max-w-[86%] self-end rounded-[16px_16px_4px_16px] bg-slate-100 px-3.5 py-2.5 dark:bg-[#232b3a]">
              Map our sign-up flow as a diagram.
            </p>
            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-900/[0.08] px-3 py-2.5 font-mono text-xs text-slate-600 dark:border-white/[0.08] dark:text-slate-400">
              <span className="flex items-center gap-2">
                <Prism app="livediagram" size={16} />
                liveworkspace · create_item
                <span className="ml-auto text-emerald-700 dark:text-emerald-400">done</span>
              </span>
            </div>
            <p>
              Done. <b>Sign-up flow</b> is in livediagram with 6 steps.
            </p>
          </>
        ) : (
          <>
            <p>
              Add liveworkspace as a connector and I can make and change your diagrams, plans,
              documents, designs, knowledgebases, sites and people.
            </p>
            {compact ? null : (
              <p className="rounded-xl border-[1.5px] border-dashed border-slate-300 px-3 py-2.5 font-mono text-xs text-slate-600 dark:border-white/20 dark:text-slate-400">
                Settings › Connectors › Add custom connector
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TerminalCard({ ok, compact }: { ok: boolean; compact: boolean }) {
  const prompt = (
    <>
      <span className="text-sky-300">~</span> <span className="text-violet-300">$</span>{' '}
    </>
  );
  const lines = ok
    ? [
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace auth login</span>
        </>,
        <>
          <span className="text-emerald-400">✓</span>{' '}
          <span className="text-slate-100">Signed in</span>
        </>,
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace find &quot;launch&quot;</span>
        </>,
        <>
          <span className="text-sky-300">diagram:</span>{' '}
          <span className="text-slate-300">Launch flow</span>
        </>,
      ]
    : [
        ...(compact
          ? []
          : [
              <>
                {prompt}
                <span className="text-slate-100">npm i -g liveworkspace</span>
              </>,
              <span className="text-slate-500">added 1 package in 2s</span>,
            ]),
        <>
          {prompt}
          <span className="text-slate-100">liveworkspace auth login</span>
        </>,
        <span className="text-slate-400">Waiting for you to approve in the browser…</span>,
      ];
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[14px] bg-[#0a0f1a] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_30px_60px_-24px_rgba(2,6,23,0.7)]">
      <div className="flex h-[34px] shrink-0 items-center gap-[7px] border-b border-white/[0.06] bg-[#0d1320] px-3">
        <span className="size-[11px] rounded-full bg-[#f87171]" />
        <span className="size-[11px] rounded-full bg-[#fbbf24]" />
        <span className="size-[11px] rounded-full bg-[#34d399]" />
        <span className="mr-10 flex-1 text-center text-xs font-medium text-slate-400">
          Terminal
        </span>
      </div>
      <div
        key={ok ? 'ok' : 'waiting'}
        className="flex flex-1 animate-fade-in flex-col gap-[5px] overflow-hidden px-4 py-3.5 font-mono text-[12.5px] leading-[1.45]"
      >
        {lines.map((line, i) => (
          <div key={i} className="truncate">
            {line}
          </div>
        ))}
        <span className="inline-block h-[15px] w-2 bg-slate-200 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

export function ToolsArt({ me }: { me: ArtState }) {
  const { mcp, cli } = me.tools;
  const any = mcp || cli;
  const beams: BeamSpec[] = [
    {
      x0: CX - 260,
      y0: CY + 20,
      x1: CX - 30,
      y1: CY + 40,
      color: '#d97757',
      w0: 30,
      w1: 4,
      opacity: mcp ? 0.5 : 0.1,
      darkOpacity: mcp ? 0.55 : 0.12,
    },
    {
      x0: CX + 260,
      y0: CY + 20,
      x1: CX + 30,
      y1: CY + 40,
      color: '#34d399',
      w0: 30,
      w1: 4,
      opacity: cli ? 0.5 : 0.1,
      darkOpacity: cli ? 0.55 : 0.12,
    },
    ...(any
      ? MCP_APPS.map((app, k): BeamSpec => ({
          x0: CX,
          y0: CY + 70,
          x1: appX(k),
          y1: CY + 150,
          color: appGlow(app),
          w0: 2,
          w1: 14,
          opacity: 0.5,
          darkOpacity: 0.6,
          order: k,
        }))
      : []),
  ];
  return (
    <Frame width={W} height={H}>
      <Halo
        x={CX}
        y={CY + 40}
        r={230}
        color={any ? '#34d399' : '#64748b'}
        alpha={0.18}
        darkAlpha={0.3}
      />
      <Beams id="wl-tools" beams={beams} width={W} height={H} sweep={any} />
      <At
        x={-40}
        y={10}
        className="h-[300px] w-[330px]"
        style={{ transform: 'perspective(1200px) rotateY(16deg)', transformOrigin: 'right center' }}
      >
        <ChatCard ok={mcp} compact={false} />
      </At>
      <At
        x={W - 290}
        y={10}
        className="h-[300px] w-[330px]"
        style={{ transform: 'perspective(1200px) rotateY(-16deg)', transformOrigin: 'left center' }}
      >
        <TerminalCard ok={cli} compact={false} />
      </At>
      <Prism app={null} size={128} x={CX} y={CY + 14} />
      {MCP_APPS.map((app, k) => {
        const x = appX(k);
        return (
          <div key={app} style={{ opacity: any ? 1 : 0.45 }} className="wl-ease">
            {any ? <Halo x={x} y={CY + 164} r={30} color={appGlow(app)} alpha={0.4} /> : null}
            <At x={x - 25} y={CY + 150} className="flex w-[50px] flex-col items-center gap-1.5">
              <Prism app={app} size={40} />
              <span className="text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-300">
                {word(app)}
              </span>
            </At>
          </div>
        );
      })}
    </Frame>
  );
}

/** The phone's Assistant and CLI: the chat and the terminal stacked at full width, each readable, nothing cut off. */
export function ToolsPhone({ me }: { me: ArtState }) {
  return (
    <div aria-hidden className="flex w-full flex-col gap-3">
      <ChatCard ok={me.tools.mcp} compact />
      <TerminalCard ok={me.tools.cli} compact />
    </div>
  );
}
