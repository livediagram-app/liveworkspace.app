// Publishing's card art (lib/landing-content.tsx "publishing"): Publish's progress, the free address, a custom
// domain with Pro, a DNS error in plain words, the speed checks, what search and social see, the Report link, and three
// rules a site runs by itself.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { SOFTWARE } from '../site-mock/sites';
import {
  Chip,
  CHROME,
  CYAN,
  CYAN_TEXT,
  GREEN,
  MiniSite,
  RED,
  SOFT,
  TEXT,
  Tick,
  WELL,
} from './site-kit';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function Padlock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={0}
        y={2.6}
        width={5}
        height={4}
        rx={0.8}
        className="fill-slate-500 dark:fill-slate-400"
      />
      <path
        d="M1 2.6 v-1 a1.5 1.5 0 0 1 3 0 v1"
        fill="none"
        className="stroke-slate-500 dark:stroke-slate-400"
        strokeWidth={0.8}
      />
    </g>
  );
}

/** Publish: building, checking and publishing, each ticked as it finishes. */
export function PublishProgressArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={30} y={10} width={140} height={76} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={40} y={24} fontSize={7} fontWeight={700} className={TEXT}>
          Publish
        </text>
        {['Building', 'Checking', 'Publishing'].map((s, i) => (
          <g key={s} className="fa-e-pop" style={at(0.3 + i * 0.35)}>
            <Tick x={45} y={38 + i * 14} r={4} />
            <text x={54} y={40.4 + i * 14} fontSize={6} className={TEXT}>
              {s}
            </text>
          </g>
        ))}
        <rect x={186} y={34} width={90} height={26} rx={13} fill="#0e7490" />
        <text x={231} y={50} fontSize={8} fontWeight={700} fill="#ffffff" textAnchor="middle">
          Publish
        </text>
      </svg>
    </Frame>
  );
}

/** The free address: the site live at its name on livesites.app, over HTTPS. */
export function AddressArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={40} y={12} width={220} height={74} rx={6} className={CHROME} strokeWidth={0.7} />
        <rect x={48} y={18} width={204} height={12} rx={6} className={WELL} />
        <Padlock x={56} y={20.6} />
        <text x={66} y={26.6} fontSize={6} className={TEXT}>
          livesites.app/live/northwind
        </text>
        <MiniSite x={48} y={34} w={204} h={46} site={SOFTWARE} />
        <g className="fa-e-pop" style={at(0.5)}>
          <Chip
            x={204}
            y={20}
            w={42}
            label="Live"
            className="fill-emerald-50 dark:fill-emerald-950"
            textClassName="fill-emerald-700 dark:fill-emerald-300"
          />
        </g>
      </svg>
    </Frame>
  );
}

/** A custom domain with Pro: waiting for DNS, the record to add, then live with automatic HTTPS. */
export function CustomDomainArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={30} y={10} width={240} height={76} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={40} y={26} fontSize={7} fontWeight={700} className={TEXT}>
          northwind.com
        </text>
        <Chip
          x={92}
          y={18}
          w={22}
          label="Pro"
          className="fill-amber-100 dark:fill-amber-500/20"
          textClassName="fill-amber-800 dark:fill-amber-200"
        />
        <g>
          <circle cx={42} cy={40} r={2.6} fill="#d97706" />
          <text x={48} y={42} fontSize={6} className={SOFT}>
            Waiting for DNS: add this record
          </text>
          <rect x={40} y={48} width={220} height={14} rx={3} className={WELL} />
          <text x={46} y={57.4} fontSize={5.8} fontFamily={MONO} className={TEXT}>
            CNAME www → sites.livesites.app
          </text>
          <text
            x={252}
            y={57.4}
            fontSize={5.4}
            fontWeight={700}
            textAnchor="end"
            className={CYAN_TEXT}
          >
            Copy
          </text>
        </g>
        <g className="fa-e-pop" style={at(0.8)}>
          <Tick x={44} y={74} r={4} />
          <text x={52} y={76.4} fontSize={6} className={TEXT}>
            Live, with HTTPS
          </text>
        </g>
      </svg>
    </Frame>
  );
}

/** A DNS error that says what is wrong and what to change. */
export function DnsErrorArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={30} y={10} width={240} height={76} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={40} y={26} fontSize={7} fontWeight={700} className={TEXT}>
          www.northwind.com
        </text>
        <circle cx={42} cy={40} r={2.6} fill={RED} />
        <text
          x={48}
          y={42}
          fontSize={6}
          fontWeight={700}
          className="fill-red-700 dark:fill-red-300"
        >
          DNS error
        </text>
        <text x={40} y={55} fontSize={5.8} className={SOFT}>
          www points at an old host (192.0.2.10).
        </text>
        <text x={40} y={66} fontSize={5.8} className={SOFT}>
          Change it to a CNAME for sites.livesites.app.
        </text>
        <g className="fa-e-pop" style={at(0.6)}>
          <rect x={40} y={71} width={52} height={11} rx={5.5} fill={CYAN} />
          <text x={66} y={78.6} fontSize={5.6} fontWeight={700} fill="#ffffff" textAnchor="middle">
            Check Again
          </text>
        </g>
      </svg>
    </Frame>
  );
}

/** Speed: every page's weight and its Core Web Vitals, green. */
export function SpeedArt() {
  const checks = [
    ['Largest paint', '0.8 s'],
    ['Layout shift', '0'],
    ['Response', '40 ms'],
  ];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {checks.map(([k, v], i) => (
          <g key={k} transform={`translate(${30 + i * 82} 14)`}>
            <circle
              cx={30}
              cy={26}
              r={20}
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={4}
            />
            <circle
              cx={30}
              cy={26}
              r={20}
              fill="none"
              stroke={GREEN}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={`${100 - i * 8} 126`}
              transform="rotate(-90 30 26)"
            />
            <text x={30} y={29} fontSize={8} fontWeight={700} textAnchor="middle" className={TEXT}>
              {v}
            </text>
            <text x={30} y={60} fontSize={5.8} textAnchor="middle" className={SOFT}>
              {k}
            </text>
          </g>
        ))}
        <text x={150} y={88} fontSize={5.6} textAnchor="middle" className={SOFT}>
          No editor code in the published pages
        </text>
      </svg>
    </Frame>
  );
}

/** Found by search: a page's title and description as a result shows them, and its social card. */
export function SeoArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={14} width={150} height={68} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={28} y={28} fontSize={5.2} className={SOFT}>
          livesites.app › live › northwind › docs
        </text>
        <text
          x={28}
          y={39}
          fontSize={7.4}
          fontWeight={600}
          className="fill-blue-700 dark:fill-blue-300"
        >
          Send your first event · Northwind
        </text>
        <text x={28} y={50} fontSize={5.4} className={SOFT}>
          Quickstarts for React, iOS, Android and
        </text>
        <text x={28} y={58} fontSize={5.4} className={SOFT}>
          server SDKs, kept in step with every release.
        </text>
        <Chip x={28} y={64} w={48} label="Sitemap" />
        <Chip x={80} y={64} w={52} label="Social card" />
        <g className="fa-e-pop" style={at(0.5)}>
          <MiniSite x={186} y={14} w={94} h={50} site={SOFTWARE} />
          <rect x={186} y={64} width={94} height={18} className={WELL} />
          <text x={190} y={75} fontSize={5.6} fontWeight={700} className={TEXT}>
            Northwind
          </text>
        </g>
      </svg>
    </Frame>
  );
}

/** Reports: every published site's Report link, reaching the platform's moderation. */
export function ReportArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={20} y={14} width={150} height={68} rx={3} fill="#0B0F14" />
        <text x={28} y={70} fontSize={5} fill="#6B7C90">
          © 2026 Northwind Analytics Ltd
        </text>
        <text
          x={162}
          y={70}
          fontSize={5}
          fill="#9FB0C3"
          textAnchor="end"
          textDecoration="underline"
        >
          Report
        </text>
        <g className="fa-e-pop" style={at(0.5)}>
          <rect x={186} y={14} width={94} height={68} rx={6} className={CHROME} strokeWidth={0.7} />
          <text x={194} y={28} fontSize={6.6} fontWeight={700} className={TEXT}>
            Report this site
          </text>
          <rect x={194} y={36} width={78} height={24} rx={3} className={WELL} />
          <text x={198} y={45} fontSize={5.4} className={SOFT}>
            What is wrong with it?
          </text>
          <rect x={232} y={66} width={40} height={11} rx={5.5} fill={CYAN} />
          <text x={252} y={73.6} fontSize={5.6} fontWeight={700} fill="#ffffff" textAnchor="middle">
            Send
          </text>
        </g>
      </svg>
    </Frame>
  );
}

// A rule as its gallery card draws it: what starts it, then each thing it does, and what came of it under them.
function RuleArt({ steps, said }: { steps: readonly [string, string, string]; said: string }) {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {steps.map((step, i) => (
          <g key={step}>
            {i > 0 ? (
              <path
                d={`M${20 + i * 90 - 7} 32 h4`}
                className="stroke-slate-500 dark:stroke-slate-400"
                strokeWidth={1.2}
                strokeLinecap="round"
              />
            ) : null}
            <g className="fa-e-pop" style={at(0.2 + i * 0.35)}>
              <rect
                x={20 + i * 90}
                y={18}
                width={80}
                height={28}
                rx={7}
                className={CHROME}
                strokeWidth={0.7}
              />
              <text
                x={60 + i * 90}
                y={34.6}
                fontSize={7.4}
                fontWeight={700}
                textAnchor="middle"
                className={TEXT}
              >
                {step}
              </text>
            </g>
          </g>
        ))}
        <g className="fa-e-pop" style={at(1.3)}>
          <rect x={50} y={60} width={200} height={20} rx={10} className={WELL} />
          <Tick x={63} y={70} r={4} />
          <text x={73} y={72.6} fontSize={7} className={TEXT}>
            {said}
          </text>
        </g>
      </svg>
    </Frame>
  );
}

/** Publish Every Friday: nothing wrong, so the week's changes go live. */
export const FridayRuleArt = () => (
  <RuleArt steps={['Friday, 5 pm', 'No Problems', 'Publish']} said="This week’s changes are live" />
);

/** Closed for the Holidays: the notice up on one date and down on the other. */
export const HolidayRuleArt = () => (
  <RuleArt steps={['24 December', 'Notice Up', 'Back to Normal']} said="Open again on 2 January" />
);

/** Follow Up if Nobody Has Replied: two days on, whoever should answer hears about it. */
export const FollowUpRuleArt = () => (
  <RuleArt steps={['Form Sent', 'Wait 2 Days', 'Remind Me']} said="Nobody has replied to Ada yet" />
);
