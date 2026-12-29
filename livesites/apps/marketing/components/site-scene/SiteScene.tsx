// The marketing pages' scenes (docs/specs/019-marketing/marketing-site.md "Feature scenes"): the site editor at work
// on one of the three example sites, in the shared browser window, one scene per feature. The hero's builds a page
// section by section and publishes it; each landing beat and feature page plays the one that shows its feature. Every
// scene is one SVG stage, so it scales to any width, and its motion is CSS (app/hero-scenes/site.css): it plays once
// as it comes into view (ScenePlayer) and settles; under reduced motion, or with no script, it is its finished frame.

import type { ReactNode } from 'react';
import { BrowserWindow, workAddress } from '@liveworkspace/marketing-site/components/BrowserWindow';
import { ARCHITECTS, BAKERY, SOFTWARE, type ExampleSite } from '../site-mock/sites';
import { SceneChrome } from './scene-chrome';
import { AskTools } from './scene-ask';
import { GalleryFlyout } from './scene-flyouts';
import { fitFrame, PageFrame } from './scene-frames';
import { at, Avatar, INK, MUTED, PANEL, STAGE_H, STAGE_W } from './scene-kit';
import { DesignPanel } from './scene-panels';
import { StylePanel } from './scene-style';
import { ConnectPanel, PublishSheet } from './scene-sheets';
import { SiteMap } from './scene-sidebar';
import { PEOPLE } from './scene-toolbar';
import { ScenePlayer } from './ScenePlayer';

export type SceneKey =
  'hero' | 'pages' | 'theme' | 'sections' | 'connected' | 'publish' | 'together' | 'ai';

// Every scene's frame is where the editor's Fit sets it: Desktop at the largest zoom across the room, Phone at 100%.
const DESKTOP = fitFrame('desktop');
const PHONE = fitFrame('phone');

/** What each scene shows, in a line: its text alternative, as the window is one picture to assistive tech. */
export const SCENE_LABELS: Readonly<Record<SceneKey, string>> = {
  hero: 'The livesites editor building a bakery’s home page section by section at desktop width, its pages in the sidebar, then publishing it',
  pages:
    'A site’s pages as a site map by route, the page switched from Desktop to Phone, and its heading centred on Phone alone, marked as an override',
  theme:
    'Style’s Shuffle moving a whole site to another preset’s type, palette and shape in one step',
  sections:
    'The Content gallery open on Team, each layout previewed in the site’s theme, saying where a press puts one',
  connected: 'Connect Content filling a site’s journal with articles from livedocuments',
  publish:
    'The Publish sheet: each step ticked to Published, the free address live, a custom domain waiting for its DNS record, and speed checks',
  together:
    'Two people editing an architecture practice’s site at once, their cursors and a comment on the page',
  ai: 'Ask AI in Tools answering a question about a software product’s site, naming the pages it read',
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
          zoom={DESKTOP.scale}
          publish={{ press: 3.4 }}
          over={<PublishSheet site={BAKERY} start={3.6} short />}
        >
          <PageFrame id="ss-hero" site={BAKERY} build={0.4} />
        </SceneChrome>
      );
    case 'pages':
      // 3 shows Phone; the heading is selected, and centred there alone, the dot appearing in Design.
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} />}
          bp="phone"
          from={{ bp: 'desktop', at: 0.8 }}
          zoom={PHONE.scale}
          fromZoom={DESKTOP.scale}
          right={{
            panel: (
              <DesignPanel
                title="Heading in Hero"
                bp="phone"
                words={BAKERY.heading}
                theme={BAKERY.theme}
                override={2.4}
              />
            ),
            appear: 1.5,
          }}
        >
          <PageFrame
            id="ss-pages"
            site={BAKERY}
            bp="phone"
            from={{ bp: 'desktop', at: 0.8 }}
            under={{ look: { centreHeading: true }, topClassName: 'ss-a ss-xout', delay: 2.4 }}
            overlay={(_, anchors) => (
              <g className="ss-a ss-fade" style={at(1.5)}>
                <rect
                  x={anchors.heading.x - 4}
                  y={anchors.heading.y - 4}
                  width={anchors.heading.w + 8}
                  height={anchors.heading.h + 8}
                  fill="none"
                  className="stroke-brand-600 dark:stroke-brand-400"
                  strokeWidth={1.8}
                />
              </g>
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
          zoom={DESKTOP.scale}
          right={{ panel: <StylePanel from={BAKERY.theme} to={BAKERY.remix} shuffle={1.2} /> }}
        >
          <PageFrame
            id="ss-theme"
            site={BAKERY}
            look={{ theme: BAKERY.theme }}
            under={{ look: { theme: BAKERY.remix }, topClassName: 'ss-a ss-xout', delay: 1.6 }}
          />
        </SceneChrome>
      );
    case 'sections':
      return (
        <SceneChrome
          siteName={ARCHITECTS.name}
          pages={<SiteMap site={ARCHITECTS} />}
          bp="desktop"
          zoom={DESKTOP.scale}
          gallery="Content"
          over={<GalleryFlyout theme={ARCHITECTS.theme} open={0.4} point={1.5} />}
        >
          <PageFrame id="ss-sections" site={ARCHITECTS} />
        </SceneChrome>
      );
    case 'connected':
      return (
        <SceneChrome
          siteName={BAKERY.name}
          pages={<SiteMap site={BAKERY} appear={{ route: '/journal/*', at: 2 }} />}
          bp="desktop"
          zoom={DESKTOP.scale}
          right={{ panel: <ConnectPanel start={0.6} /> }}
        >
          <PageFrame id="ss-connected" site={JOURNAL} />
          <g className="ss-a ss-xout" style={at(1.9)}>
            <PageFrame id="ss-connected-before" site={BAKERY} />
          </g>
        </SceneChrome>
      );
    case 'publish':
      return (
        <SceneChrome
          siteName={SOFTWARE.name}
          pages={<SiteMap site={SOFTWARE} />}
          bp="desktop"
          zoom={DESKTOP.scale}
          publish={{ press: 0.3 }}
          over={<PublishSheet site={SOFTWARE} start={0.5} />}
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
          zoom={DESKTOP.scale}
        >
          <PageFrame id="ss-together" site={ARCHITECTS} />
          <Cursor x={420} y={250} name={PEOPLE.priya.name} color={PEOPLE.priya.color} delay={0.4} />
          <Cursor x={790} y={430} name={PEOPLE.sam.name} color={PEOPLE.sam.color} delay={0.9} />
          <g className="ss-a ss-pop" style={at(1.6)}>
            <Avatar
              x={560}
              y={318}
              initials={PEOPLE.sam.initials}
              color={PEOPLE.sam.color}
              r={13}
            />
            <g transform="translate(582 290)">
              <rect
                width={238}
                height={92}
                rx={12}
                className={PANEL}
                strokeWidth={1}
                filter="url(#ss-pop)"
              />
              <Avatar
                x={22}
                y={22}
                initials={PEOPLE.sam.initials}
                color={PEOPLE.sam.color}
                r={10}
              />
              <text x={40} y={26} fontSize={12} fontWeight={650} className={INK}>
                {PEOPLE.sam.name}
                <tspan dx={6} fontSize={10.5} fontWeight={500} className={MUTED}>
                  now
                </tspan>
              </text>
              <text x={14} y={50} fontSize={12} className={INK}>
                Can the hero say Lagos first?
              </text>
              <rect
                x={10.5}
                y={60.5}
                width={217}
                height={22}
                rx={11}
                className="fill-white stroke-slate-200 dark:fill-slate-950 dark:stroke-slate-700"
                strokeWidth={1}
              />
              <text x={22} y={75} fontSize={10.5} className={MUTED}>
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
          zoom={DESKTOP.scale}
          tools
          over={
            <AskTools
              start={0.8}
              question="Which pages still say v4.1?"
              answer={[
                { text: 'Two still say v4.1: the Product page', cite: 1 },
                { text: 'and the Pricing page.', cite: 2 },
                { text: 'The docs and the changelog already' },
                { text: 'say v4.2.' },
              ]}
              sources={[
                { title: 'Product', route: '/product' },
                { title: 'Pricing', route: '/pricing' },
              ]}
            />
          }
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
      address={workAddress('livesites.app', 'design', site.name)}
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
