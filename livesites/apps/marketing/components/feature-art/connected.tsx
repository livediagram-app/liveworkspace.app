// Connected content's card art (lib/landing-content.tsx "connected"): articles from livedocuments as a blog, a
// knowledgebase's pages as docs, a liveplanner form whose answers land in a sheet, a livedesign design on a page, and
// a change at the source reaching the site.

import type { ReactNode } from 'react';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { ARCHITECTS } from '../site-mock/sites';
import { APP, AppMark, CHROME, CYAN, Flow, GREEN, MiniSite, SOFT, TEXT, WELL } from './site-kit';

function Source({
  x,
  label,
  app,
  children,
}: {
  x: number;
  label: string;
  app: keyof typeof APP;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect x={x} y={14} width={100} height={70} rx={6} className={CHROME} strokeWidth={0.7} />
      <AppMark x={x + 7} y={20} app={app} size={7} />
      <text x={x + 18} y={26} fontSize={6} fontWeight={700} className={TEXT}>
        {label}
      </text>
      {children}
    </g>
  );
}

const BLOG = ['Why we bake at 2am', 'Shipton Mill', 'Our winter rye'];

/** Articles: livedocuments articles as the site's journal, each its own page under /journal/*. */
export function ArticlesArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Source x={20} label="livedocuments" app="livedocuments">
          {BLOG.map((t, i) => (
            <g key={t} transform={`translate(27 ${36 + i * 15})`}>
              <rect width={86} height={11} rx={2} className={WELL} />
              <text x={4} y={7.6} fontSize={5.4} className={TEXT}>
                {t}
              </text>
            </g>
          ))}
        </Source>
        <Flow x1={128} x2={152} y={48} />
        <g>
          <rect x={160} y={14} width={120} height={70} rx={3} fill="#F6EFE4" />
          <text x={168} y={28} fontSize={8} fontFamily="Georgia, serif" fill="#2B1D14">
            From the Journal
          </text>
          {BLOG.map((t, i) => (
            <g key={t} className="fa-e-pop" style={at(0.4 + i * 0.2)}>
              <rect x={168 + i * 37} y={36} width={33} height={40} rx={3} fill="#FBF7F0" />
              <rect x={171 + i * 37} y={39} width={6} height={6} rx={1.6} fill="#d97706" />
              <text
                x={171 + i * 37}
                y={54}
                fontSize={4.2}
                fontFamily="Georgia, serif"
                fill="#2B1D14"
              >
                {t.split(' ').slice(0, 2).join(' ')}
              </text>
              <text
                x={171 + i * 37}
                y={60}
                fontSize={4.2}
                fontFamily="Georgia, serif"
                fill="#2B1D14"
              >
                {t.split(' ').slice(2).join(' ')}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

/** Docs: a knowledgebase's page tree as the site's docs and their navigation. */
export function DocsArt() {
  const tree = ['Getting started', 'Send events', 'Cohorts', 'Warehouse sync'];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Source x={20} label="liveknowledge" app="liveknowledge">
          {tree.map((t, i) => (
            <text
              key={t}
              x={i === 0 ? 28 : 36}
              y={42 + i * 11}
              fontSize={5.6}
              className={i === 0 ? TEXT : SOFT}
              fontWeight={i === 0 ? 700 : 500}
            >
              {t}
            </text>
          ))}
        </Source>
        <Flow x1={128} x2={152} y={48} />
        <rect x={160} y={14} width={120} height={70} rx={3} fill="#0B0F14" />
        <rect x={160} y={14} width={40} height={70} fill="#111823" />
        {tree.map((t, i) => (
          <text
            key={t}
            x={164}
            y={28 + i * 10}
            fontSize={4.6}
            fill={i === 1 ? '#5B8CFF' : '#9FB0C3'}
          >
            {t}
          </text>
        ))}
        <g className="fa-e-in" style={at(0.4)}>
          <text x={208} y={30} fontSize={7.4} fontWeight={700} fill="#E6EDF3">
            Send events
          </text>
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={208}
              y={38 + i * 8}
              width={i === 3 ? 40 : 64}
              height={3}
              rx={1.5}
              fill="#9FB0C3"
              opacity={0.5}
            />
          ))}
        </g>
      </svg>
    </Frame>
  );
}

/** Forms: a liveplanner form on the page, its answer landing as a row in the form's sheet. */
export function FormsArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={14} width={112} height={70} rx={3} fill="#5B6236" />
        <text x={28} y={28} fontSize={7.6} fontFamily="Georgia, serif" fill="#F6EFE4">
          Order for Saturday
        </text>
        {['Your name', 'Loaves'].map((f, i) => (
          <g key={f}>
            <rect x={28} y={36 + i * 14} width={70} height={10} rx={2} fill="#F6EFE4" />
            <text x={31} y={42.6 + i * 14} fontSize={4.6} fill="#5A4636">
              {f}
            </text>
          </g>
        ))}
        <rect x={28} y={66} width={34} height={11} rx={5.5} fill="#F6EFE4" />
        <text x={45} y={73.4} fontSize={5} fontWeight={700} fill="#5B6236" textAnchor="middle">
          Reserve
        </text>
        <Flow x1={140} x2={164} y={48} />
        <rect x={172} y={14} width={108} height={70} rx={6} className={CHROME} strokeWidth={0.7} />
        <AppMark x={179} y={20} app="liveplanner" size={7} />
        <text x={190} y={26} fontSize={6} fontWeight={700} className={TEXT}>
          Orders sheet
        </text>
        {[0, 1, 2].map((r) => (
          <g
            key={r}
            className={r === 2 ? 'fa-e-pop' : undefined}
            style={r === 2 ? at(0.6) : undefined}
          >
            <rect
              x={179}
              y={34 + r * 14}
              width={94}
              height={11}
              rx={2}
              className={r === 2 ? 'fill-emerald-50 dark:fill-emerald-950' : WELL}
            />
            <rect
              x={183}
              y={38 + r * 14}
              width={30}
              height={3}
              rx={1.5}
              className="fill-slate-400 dark:fill-slate-500"
            />
            <rect
              x={222}
              y={38 + r * 14}
              width={18}
              height={3}
              rx={1.5}
              className="fill-slate-400 dark:fill-slate-500"
            />
            {r === 2 ? <circle cx={266} cy={39.5 + r * 14} r={2.4} fill={GREEN} /> : null}
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/** Designs: a livedesign design's page placed on the site as a picture. */
export function DesignsArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Source x={20} label="livedesign" app="livedesign">
          <rect x={30} y={36} width={80} height={40} rx={3} fill="#111" />
          <path d="M40 68 L60 48 L74 60 L84 52 L100 68 Z" fill="#E2351C" />
        </Source>
        <Flow x1={128} x2={152} y={48} />
        <MiniSite x={160} y={14} w={120} h={70} site={ARCHITECTS} />
        <g className="fa-e-pop" style={at(0.5)}>
          <rect x={230} y={30} width={42} height={26} rx={2} fill="#111" />
          <path d="M235 52 L246 40 L254 47 L260 43 L268 52 Z" fill="#E2351C" />
          <rect
            x={229}
            y={29}
            width={44}
            height={28}
            rx={2}
            fill="none"
            stroke={CYAN}
            strokeWidth={1}
          />
        </g>
      </svg>
    </Frame>
  );
}

/** Kept true: an article changed at its source, and the published site following it. */
export function KeptTrueArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Source x={20} label="Our winter rye" app="livedocuments">
          <rect
            x={27}
            y={36}
            width={80}
            height={3}
            rx={1.5}
            className="fill-slate-300 dark:fill-slate-600"
          />
          <rect
            x={27}
            y={44}
            width={64}
            height={3}
            rx={1.5}
            className="fill-slate-300 dark:fill-slate-600"
          />
          <rect
            x={27}
            y={52}
            width={72}
            height={6}
            rx={1.5}
            fill="#fde68a"
            className="fa-e-pop"
            style={at(0.3)}
          />
          <text x={29} y={56.6} fontSize={4.4} fill="#78350f" className="fa-e-pop" style={at(0.3)}>
            Now baked on Fridays too
          </text>
        </Source>
        <g
          transform="translate(140 38)"
          className="stroke-slate-400 dark:stroke-slate-500"
          fill="none"
          strokeWidth={1.2}
          strokeLinecap="round"
        >
          <path d="M2 10 a8 8 0 0 1 14 -5 M18 10 a8 8 0 0 1 -14 5" />
          <path d="M14 2 l2 3 l-3 1 M6 18 l-2 -3 l3 -1" />
        </g>
        <rect x={172} y={14} width={108} height={70} rx={3} fill="#F6EFE4" />
        <text x={180} y={30} fontSize={8} fontFamily="Georgia, serif" fill="#2B1D14">
          Our winter rye
        </text>
        <rect x={180} y={38} width={84} height={3} rx={1.5} fill="#5A4636" opacity={0.4} />
        <rect
          x={180}
          y={46}
          width={84}
          height={7}
          rx={1.5}
          fill="#fde68a"
          className="fa-e-pop"
          style={at(0.9)}
        />
        <text x={182} y={51} fontSize={4.4} fill="#78350f" className="fa-e-pop" style={at(0.9)}>
          Now baked on Fridays too
        </text>
      </svg>
    </Frame>
  );
}
