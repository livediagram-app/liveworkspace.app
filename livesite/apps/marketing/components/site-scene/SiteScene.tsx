// The marketing pages' scenes (docs/specs/019-marketing/marketing-site.md "Scenes"): the site editor at work on one
// of the three example sites, in the shared browser window, one scene per feature. The hero's builds a page section
// by section and publishes it; each landing beat and feature page plays the one that shows its feature. Every scene
// is one SVG stage, so it scales to any width, and its motion is CSS (app/hero-scenes/site.css): it plays once as it
// comes into view (ScenePlayer) and settles; under reduced motion, or with no script, it is its finished frame.

import { BrowserWindow, workAddress } from '@liveworkspace/marketing-site/components/BrowserWindow';
import type { ReactNode } from 'react';
import { ARCHITECTS, BAKERY, SOFTWARE, type ExampleSite } from '../site-mock/sites';
import { at, Avatar, INK, MUTED, PANEL, SceneChrome, STAGE_H, STAGE_W } from './scene-chrome';
import { fitFrame, PageFrame } from './scene-frames';
import {
  AskPanel,
  ConnectPanel,
  DesignPanel,
  PublishPanel,
  SectionsPanel,
  SiteMap,
} from './scene-panels';
import { StylePanel } from './scene-style-panel';
import { ScenePlayer } from './ScenePlayer';

export type SceneKey =
  'hero' | 'pages' | 'theme' | 'sections' | 'connected' | 'publish' | 'together' | 'ai';

// Every scene's frame is where the editor's Fit sets it: Desktop at the largest zoom across the room, Phone at 100%.
const DESKTOP_ZOOM = fitFrame('desktop').scale;

/** What each scene shows, in a line: its text alternative, as the window is one picture to assistive tech. */
export const SCENE_LABELS: Readonly<Record<SceneKey, string>> = {
  hero: 'The livesite editor building a bakery’s home page section by section at desktop width, its pages in the sidebar, then publishing it',
  pages:
    'A site’s pages as a site map by route, the page switched from Desktop to Phone, and a heading given its own size on Phone, marked as an override',
  theme: 'Style changing a whole site’s type, palette and shape in one step',
  sections:
    'The Section Library, each kind previewed in the site’s theme, and a new section added to a page',
  connected: 'Connect Content filling a site’s journal with articles from livedocuments',
  publish:
    'The Publish panel: progress ticked off, the free address live, a custom domain waiting for DNS and speed checks',
  together:
    'Two people editing an architecture practice’s site at once, their cursors and a comment on the page',
  ai: 'Ask AI answering a question about a software product’s site, naming the pages it read',
};

const JOURNAL: ExampleSite = {
  ...BAKERY,
  listTitle: 'From the Journal',
  listAside: 'All 24 stories',
  cards: [
    { tag: '14 Dec · 8 min', title: 'Why we bake at 2am', meta: 'A shift with Priya' },
    { tag: '2 Dec · 5 min', title: 'Shipton Mill', meta: 'Stoneground flour' },
    { tag: '21 Nov · 4 min', title: 'Our winter rye', meta: 'Treacle and seeds' },
    { tag: '9 Nov · 6 min', title: 'The new oven', meta: 'Forty years old' },
  ],
};

function Toast({ x, y, text, delay }: { x: number; y: number; text: string; delay: number }) {
  const w = text.length * 6.6 + 44;
  return (
    <g transform={`translate(${x - w} ${y})`}>
      <g className="ss-a ss-pop" style={at(delay)}>
        <rect
          width={w}
          height={34}
          rx={17}
          className={PANEL}
          strokeWidth={1}
          filter="url(#ss-lift)"
        />
        <circle cx={20} cy={17} r={5} fill="#059669" />
        <text x={34} y={21.5} fontSize={12.5} fontWeight={600} className={INK}>
          {text}
        </text>
      </g>
    </g>
  );
}

function Cursor({
  x,
  y,
  name,
  color,
  delay,
}: {
  x: number;
  y: number;
  name: string;
  color: string;
  delay: number;
}) {
  return (
    <g className="ss-a ss-glide" style={at(delay)}>
      <g transform={`translate(${x} ${y})`}>
        <path
          d="M0 0 L0 16 L4.5 12 L7.4 18.4 L10 17.2 L7.1 11 L13.2 10.6 Z"
          fill={color}
          stroke="#ffffff"
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <rect x={12} y={16} width={name.length * 7 + 12} height={18} rx={6} fill={color} />
        <text x={18} y={29} fontSize={11} fontWeight={700} fill="#ffffff">
          {name}
        </text>
      </g>
    </g>
  );
}

function Scene({ scene }: { scene: SceneKey }): ReactNode {
  switch (scene) {
    case 'hero':
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          publish={{ press: 3.4 }}
        >
          <PageFrame id="ss-hero" site={BAKERY} build={0.4} />
          <Toast x={STAGE_W - 16} y={64} text={`Live at ${BAKERY.address}`} delay={4} />
        </SceneChrome>
      );
    case 'pages':
      // 3 shows Phone; the heading is selected and given its own size there, the dot appearing in Design.
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} />}
          bp="phone"
          from={{ bp: 'desktop', at: 0.8 }}
          zoom={1}
          fromZoom={DESKTOP_ZOOM}
          right={{ panel: <DesignPanel dot={2.2} />, appear: 1.5 }}
        >
          <PageFrame
            id="ss-pages"
            site={BAKERY}
            bp="phone"
            from={{ bp: 'desktop', at: 0.8 }}
            overlay={() => (
              <rect
                x={18}
                y={96}
                width={366}
                height={150}
                fill="none"
                className="ss-a ss-pop stroke-brand-500"
                strokeWidth={3}
                style={at(1.5)}
              />
            )}
          />
        </SceneChrome>
      );
    case 'theme':
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          style
          right={{
            panel: (
              <StylePanel name={BAKERY.name} from={BAKERY.theme} to={BAKERY.remix} shuffle={1.2} />
            ),
          }}
        >
          <PageFrame
            id="ss-theme"
            site={BAKERY}
            theme={BAKERY.theme}
            under={{ theme: BAKERY.remix, topClassName: 'ss-a ss-xout', delay: 1.6 }}
          />
        </SceneChrome>
      );
    case 'sections':
      return (
        <SceneChrome
          siteName={ARCHITECTS.name}
          pages={<SiteMap site={ARCHITECTS} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          addSection
          right={{ panel: <SectionsPanel theme={ARCHITECTS.theme} picked={1} /> }}
        >
          <PageFrame
            id="ss-sections"
            site={ARCHITECTS}
            overlay={(frame, anchors) => (
              <g className="ss-a ss-pop" style={at(1)}>
                <line
                  x1={0}
                  x2={frame.w / frame.scale}
                  y1={anchors.list - 30}
                  y2={anchors.list - 30}
                  className="stroke-brand-400"
                  strokeWidth={4}
                  strokeDasharray="14 10"
                />
              </g>
            )}
          />
        </SceneChrome>
      );
    case 'connected':
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          right={{ panel: <ConnectPanel start={0.6} /> }}
        >
          <PageFrame id="ss-connected" site={JOURNAL} />
        </SceneChrome>
      );
    case 'publish':
      return (
        <SceneChrome
          siteName={SOFTWARE.name}
          pages={<SiteMap site={SOFTWARE} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          publish={{ press: 0.3 }}
          right={{ panel: <PublishPanel site={SOFTWARE} start={0.8} /> }}
        >
          <PageFrame id="ss-publish" site={SOFTWARE} />
        </SceneChrome>
      );
    case 'together':
      return (
        <SceneChrome
          siteName={ARCHITECTS.name}
          pages={<SiteMap site={ARCHITECTS} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
        >
          <PageFrame id="ss-together" site={ARCHITECTS} />
          <Cursor x={420} y={250} name="Priya" color="#d97706" delay={0.4} />
          <Cursor x={800} y={420} name="Sam" color="#7c3aed" delay={0.9} />
          <g className="ss-a ss-pop" style={at(1.6)}>
            <Avatar x={560} y={330} initials="RH" color="#7c3aed" r={14} />
            <g transform="translate(582 300)">
              <rect
                width={232}
                height={66}
                rx={12}
                className={PANEL}
                strokeWidth={1}
                filter="url(#ss-lift)"
              />
              <text x={14} y={24} fontSize={12} fontWeight={650} className={INK}>
                Sam
              </text>
              <text x={14} y={44} fontSize={12} className={INK}>
                Can the hero say Lagos first?
              </text>
              <text x={14} y={59} fontSize={10.5} className={MUTED}>
                Reply
              </text>
            </g>
          </g>
        </SceneChrome>
      );
    case 'ai':
      return (
        <SceneChrome
          siteName={SOFTWARE.name}
          pages={<SiteMap site={SOFTWARE} />}
          bp="desktop"
          zoom={DESKTOP_ZOOM}
          right={{ panel: <AskPanel start={0.8} /> }}
        >
          <PageFrame id="ss-ai" site={SOFTWARE} />
        </SceneChrome>
      );
  }
}

/**
 * One scene in the browser window, its address the editor's. `play` decides when it plays: `load` (the hero, in
 * the first screen) or `view` (a beat or a feature page, once it scrolls into view).
 */
export function SiteScene({ scene, play = 'view' }: { scene: SceneKey; play?: 'load' | 'view' }) {
  const site =
    scene === 'publish' || scene === 'ai'
      ? SOFTWARE
      : scene === 'sections' || scene === 'together'
        ? ARCHITECTS
        : BAKERY;
  return (
    <BrowserWindow
      address={workAddress('livesite.app', 'design', site.name)}
      label={SCENE_LABELS[scene]}
    >
      <ScenePlayer play={play}>
        <svg viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} className="block h-auto w-full" aria-hidden>
          <Scene scene={scene} />
        </svg>
      </ScenePlayer>
    </BrowserWindow>
  );
}
