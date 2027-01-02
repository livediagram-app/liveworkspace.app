// Illustrations for livesites's Publishing articles, drawn from livesites/docs/specs/040-publishing: the Publish
// panel's progress and addresses, a custom domain's record and states, the speed checks, search and social
// previews, and the Report link with its form. Composed from the shared primitives; connectors are elbows.

import { Arrow, Label, Scene } from '@liveworkspace/help-site/art/primitives';
import { Card, Chip, TickDisc, Window } from '@liveworkspace/help-site/art/parts';
import { AddressBar, SitePage } from '../site-art';

const STEPS = [
  '7 pages built, no editor code sent to visitors',
  '23 pictures resized, 1.8 MB down to 412 KB',
  'Every link checked, none broken',
  'Going live',
];

/** The Publish panel mid-publish: the bar, the steps ticked, and the free address Live. */
export function PublishPanelScene() {
  return (
    <Scene>
      <Card x={60} y={12} w={280} h={216} r={12}>
        <Label x={76} y={32} size={10.5} weight={700} tone="strong">
          Publish Harbour &amp; Hearth
        </Label>
        <rect x={76} y={46} width={248} height={6} rx={3} className="fill-slate-100" />
        <rect x={76} y={46} width={210} height={6} rx={3} className="fill-brand-500" />
        {STEPS.map((s, i) => (
          <g key={s}>
            {i < 3 ? (
              <TickDisc cx={84} cy={72 + i * 22} r={7} />
            ) : (
              <circle
                cx={84}
                cy={72 + i * 22}
                r={6}
                className="fill-none stroke-brand-500"
                strokeWidth={1.5}
                strokeDasharray="6 3"
              />
            )}
            <Label x={98} y={72.5 + i * 22} size={8.5} tone={i < 3 ? 'body' : 'accent'}>
              {s}
            </Label>
          </g>
        ))}
        <line x1={76} y1={160} x2={324} y2={160} className="stroke-slate-100" strokeWidth={1} />
        <Label x={76} y={176} size={8} weight={700} tone="muted">
          ADDRESSES
        </Label>
        <Label x={76} y={196} size={9} weight={600} tone="strong">
          livesites.app/live/harbourandhearth
        </Label>
        <Chip x={276} y={188} label="Live" tone="emerald" h={16} size={8} />
      </Card>
    </Scene>
  );
}

/** A custom domain: the CNAME record to add, and the states it moves through to Live. */
export function CustomDomainScene() {
  const states = [
    { label: 'Waiting for DNS', tone: 'amber' as const, x: 22 },
    { label: 'Issuing Certificate', tone: 'brand' as const, x: 148 },
    { label: 'Live', tone: 'emerald' as const, x: 300 },
  ];
  return (
    <Scene>
      <Card x={22} y={16} w={356} h={96} r={10}>
        <Label x={36} y={34} size={9.5} weight={700} tone="strong">
          Add this record at your DNS provider
        </Label>
        {['Type', 'Name', 'Value'].map((h, i) => (
          <Label key={h} x={36 + [0, 60, 130][i]!} y={54} size={8} weight={700} tone="muted">
            {h}
          </Label>
        ))}
        <rect x={32} y={62} width={336} height={22} rx={5} className="fill-slate-50" />
        <Label x={36} y={73.5} size={9} weight={600} tone="strong">
          CNAME
        </Label>
        <Label x={96} y={73.5} size={9} weight={600} tone="strong">
          www
        </Label>
        <Label x={166} y={73.5} size={9} weight={600} tone="strong">
          sites.livesites.app
        </Label>
        <Label x={360} y={73.5} anchor="end" size={8.5} weight={600} tone="accent">
          Copy
        </Label>
        <Label x={36} y={100} size={8} tone="muted">
          www.harbourandhearth.co.uk
        </Label>
      </Card>
      {states.map((s, i) => (
        <g key={s.label}>
          <Chip x={s.x} y={150} label={s.label} tone={s.tone} h={22} size={9} />
          {i < 2 && (
            <Arrow
              from={[s.x + (i === 0 ? 92 : 112), 161]}
              to={[states[i + 1]!.x - 4, 161]}
              kind="elbow"
            />
          )}
        </g>
      ))}
      <Label x={200} y={200} anchor="middle" size={8.5} tone="muted">
        HTTPS turns on by itself once the record is seen
      </Label>
    </Scene>
  );
}

const VITALS = [
  { name: 'Largest Paint', value: '1.4 s' },
  { name: 'Layout Shift', value: '0.02' },
  { name: 'Response', value: '90 ms' },
];

/** Speed checks: the home page's three estimates, each Good, and the measured page weight. */
export function SpeedScene() {
  return (
    <Scene>
      <Card x={30} y={18} w={340} h={204} r={12}>
        <Label x={46} y={38} size={10} weight={700} tone="strong">
          Speed, last publish
        </Label>
        <Label x={354} y={38} anchor="end" size={8.5} tone="muted">
          Home page
        </Label>
        {VITALS.map((v, i) => (
          <g key={v.name}>
            <rect
              x={46 + i * 106}
              y={54}
              width={96}
              height={78}
              rx={8}
              className="fill-emerald-50 stroke-emerald-200"
              strokeWidth={0.75}
            />
            <Label x={56 + i * 106} y={72} size={8.5} weight={600} tone="body">
              {v.name}
            </Label>
            <Label x={56 + i * 106} y={96} size={16} weight={800} tone="strong">
              {v.value}
            </Label>
            <Label
              x={56 + i * 106}
              y={118}
              size={8}
              weight={700}
              className="fill-emerald-700 dark:fill-emerald-300"
            >
              Good · Estimated
            </Label>
          </g>
        ))}
        <Label x={46} y={158} size={9} weight={600} tone="strong">
          Page weight
        </Label>
        <rect x={130} y={152} width={224} height={10} rx={5} className="fill-slate-100" />
        <rect x={130} y={152} width={70} height={10} rx={5} className="fill-brand-500" />
        <Label x={46} y={186} size={8.5} tone="body">
          48 KB of HTML and CSS before pictures, no editor code
        </Label>
        <Label x={46} y={204} size={8.5} weight={600} tone="accent">
          All Pages
        </Label>
      </Card>
    </Scene>
  );
}

/** Search and social: a page's title and description as a search result, and its social card. */
export function SeoScene() {
  return (
    <Scene>
      <Card x={16} y={30} w={196} h={110} r={10}>
        <Label x={28} y={50} size={7.5} tone="muted">
          livesites.app › live › harbourandhearth › menu
        </Label>
        <Label
          x={28}
          y={70}
          size={11}
          weight={700}
          className="fill-indigo-700 dark:fill-indigo-300"
        >
          Menu · Harbour &amp; Hearth
        </Label>
        <Label x={28} y={92} size={8.5} tone="body">
          Seasonal plates from the harbour,
        </Label>
        <Label x={28} y={106} size={8.5} tone="body">
          baked and cooked each morning.
        </Label>
      </Card>
      <Card x={228} y={18} w={158} h={150} r={10}>
        <SitePage x={234} y={24} w={146} h={86} at="desktop" />
        <Label x={238} y={128} size={7.5} tone="muted">
          livesites.app/live/harbourandhearth
        </Label>
        <Label x={238} y={146} size={9.5} weight={700} tone="strong">
          Menu · Harbour &amp; Hearth
        </Label>
      </Card>
      <Label x={114} y={160} anchor="middle" size={8.5} weight={600} tone="muted">
        In search
      </Label>
      <Label x={307} y={186} anchor="middle" size={8.5} weight={600} tone="muted">
        When the link is shared
      </Label>
      <Chip x={60} y={200} label="sitemap.xml" tone="slate" h={18} size={8.5} />
      <Chip x={150} y={200} label="robots.txt" tone="slate" h={18} size={8.5} />
    </Scene>
  );
}

const REASONS = ['Phishing or Fraud', 'Malware', 'Spam', 'Impersonation'];

/** Reporting: a site's address with /.well-known/report added, and the Report This Site form it opens. */
export function ReportScene() {
  return (
    <Scene>
      <Window x={14} y={24} w={176} h={190}>
        <AddressBar x={22} y={52} w={160} address="livesites.app/live/cheap-deals" />
        <SitePage x={24} y={76} w={156} h={112} at="desktop" />
        <Label x={102} y={202} anchor="middle" size={8} tone="muted">
          …/cheap-deals/.well-known/report
        </Label>
      </Window>
      <Arrow from={[190, 202]} to={[214, 120]} kind="elbow" />
      <Card x={218} y={24} w={170} h={190} r={10}>
        <Label x={230} y={44} size={10} weight={700} tone="strong">
          Report This Site
        </Label>
        <Label x={230} y={62} size={8} tone="muted">
          Why are you reporting it?
        </Label>
        {REASONS.map((r, i) => (
          <g key={r}>
            <circle
              cx={236}
              cy={80 + i * 20}
              r={4.5}
              className={i === 0 ? 'fill-brand-500' : 'fill-white stroke-slate-300'}
              strokeWidth={1}
            />
            <Label x={246} y={80.5 + i * 20} size={8.5} tone="body">
              {r}
            </Label>
          </g>
        ))}
        <rect
          x={230}
          y={160}
          width={146}
          height={20}
          rx={5}
          className="fill-slate-50 stroke-slate-200"
          strokeWidth={0.75}
        />
        <rect x={300} y={188} width={76} height={18} rx={6} className="fill-brand-600" />
        <Label x={338} y={197.5} anchor="middle" size={8.5} weight={700} tone="onAccent">
          Report
        </Label>
      </Card>
    </Scene>
  );
}
