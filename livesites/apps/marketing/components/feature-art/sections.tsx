// The Section Library's card art (lib/landing-content.tsx "sections"): the kinds, each in the site's own Theme; a
// section added where the line shows; the connected kinds; one kind in two Themes.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { ARCHITECTS, BAKERY, type SiteTheme } from '../site-mock/sites';
import { APP, CYAN, MiniSite, SOFT, TEXT } from './site-kit';

function Tile({
  x,
  y,
  name,
  theme,
  app,
  chosen,
}: {
  x: number;
  y: number;
  name: string;
  theme: SiteTheme;
  app?: keyof typeof APP;
  chosen?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={56}
        height={34}
        rx={4}
        fill={theme.bg}
        stroke={chosen ? CYAN : '#cbd5e1'}
        strokeWidth={chosen ? 1.2 : 0.6}
      />
      <rect x={x + 5} y={y + 6} width={22} height={3.4} rx={1} fill={theme.ink} />
      <rect x={x + 5} y={y + 12} width={34} height={2} rx={1} fill={theme.muted} opacity={0.5} />
      <rect
        x={x + 5}
        y={y + 19}
        width={14}
        height={6}
        rx={Math.min(3, theme.radius / 3)}
        fill={theme.accent}
      />
      {app ? <rect x={x + 45} y={y + 5} width={6} height={6} rx={1.6} fill={APP[app]} /> : null}
      <text x={x + 28} y={y + 43} fontSize={5.6} textAnchor="middle" className={SOFT}>
        {name}
      </text>
    </g>
  );
}

/** Some of the kinds (Hero, Features, Work, Gallery, Team, Pricing), previewed in the site's Theme, never grey. */
export function SectionKindsArt() {
  const kinds = ['Hero', 'Features', 'Work', 'Gallery', 'Team', 'Pricing'];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {kinds.map((k, i) => (
          <Tile
            key={k}
            x={18 + (i % 3) * 62}
            y={4 + Math.floor(i / 3) * 46}
            name={k}
            theme={BAKERY.theme}
            chosen={i === 1}
          />
        ))}
        <g className="fa-e-pop" style={at(0.6)}>
          <MiniSite x={214} y={8} w={70} h={80} site={BAKERY} bp="tablet" />
        </g>
      </svg>
    </Frame>
  );
}

/** Adding one: a click adds it after the selected section, a drag places it where the line shows. */
export function SectionAddArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <MiniSite x={90} y={4} w={120} h={88} site={ARCHITECTS} />
        <g className="fa-e-in" style={at(0.3)}>
          <line
            x1={84}
            x2={216}
            y1={58}
            y2={58}
            stroke={CYAN}
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <rect x={126} y={52} width={48} height={12} rx={6} fill="#0e7490" />
          <text x={150} y={60.4} fontSize={5.8} fontWeight={700} fill="#ffffff" textAnchor="middle">
            + Add Section
          </text>
        </g>
        <g className="fa-e-pop" style={at(0.9)}>
          <Tile x={232} y={32} name="Work" theme={ARCHITECTS.theme} chosen />
        </g>
        <Tile x={12} y={32} name="Text" theme={ARCHITECTS.theme} />
      </svg>
    </Frame>
  );
}

/** The connected kinds: Articles, Docs, Forms and Designs, each carrying its app's mark. */
export function ConnectedKindsArt() {
  const kinds: { name: string; app: keyof typeof APP }[] = [
    { name: 'Articles', app: 'livedocuments' },
    { name: 'Docs', app: 'liveknowledge' },
    { name: 'Forms', app: 'liveplanner' },
    { name: 'Designs', app: 'livedesign' },
  ];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {kinds.map((k, i) => (
          <g
            key={k.name}
            className={i === 0 ? 'fa-e-pop' : undefined}
            style={i === 0 ? at(0.4) : undefined}
          >
            <Tile
              x={20 + i * 68}
              y={20}
              name={k.name}
              theme={BAKERY.theme}
              app={k.app}
              chosen={i === 0}
            />
          </g>
        ))}
        <text x={20} y={86} fontSize={5.8} className={TEXT} fontWeight={600}>
          Connected
        </text>
      </svg>
    </Frame>
  );
}

/** In your Theme: the same Hero kind drawn in two sites' Themes, so a preview is what the page will look like. */
export function SectionThemeArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {[BAKERY.theme, ARCHITECTS.theme, BAKERY.remix].map((t, i) => (
          <g key={t.name}>
            <rect
              x={22 + i * 88}
              y={14}
              width={78}
              height={56}
              rx={5}
              fill={t.bg}
              className="stroke-slate-300 dark:stroke-slate-600"
              strokeWidth={0.6}
            />
            <text
              x={30 + i * 88}
              y={34}
              fontSize={9}
              fontFamily={t.heading}
              fontWeight={t.headingWeight}
              fill={t.ink}
            >
              Hero
            </text>
            <rect
              x={30 + i * 88}
              y={40}
              width={48}
              height={3}
              rx={1}
              fill={t.muted}
              opacity={0.6}
            />
            <rect
              x={30 + i * 88}
              y={50}
              width={24}
              height={9}
              rx={Math.min(4.5, t.radius / 2)}
              fill={t.accent}
            />
            <text x={61 + i * 88} y={82} fontSize={5.6} textAnchor="middle" className={SOFT}>
              {t.name}
            </text>
          </g>
        ))}
      </svg>
    </Frame>
  );
}
