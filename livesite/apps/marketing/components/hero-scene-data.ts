// The editor-window scenes (docs/specs/019-marketing/marketing-site.md "Story beats"): a live
// site at work, each in the editor window it is drawn in. Each landing beat and
// feature category page plays the one that shows its feature (FeatureScene.tsx), so a scene is
// declared once, here.
//
// The data alone, without the boards: a page that shows one scene (FeatureScene) loads only that
// scene's board, never all of them.

import type { TabDef } from './hero-editor-window';

export type HeroSceneKey = 'together';

type HeroSceneData = {
  key: HeroSceneKey;
  // The design's name in the window's header.
  title: string;
  tabs: TabDef[];
  shared: boolean;
  // The landscape viewBox, when the scene reaches past the shared 600 by 400 one (LANDSCAPE_VIEWBOX):
  // as tall, so the canvas draws it at the same scale, only wider.
  landscapeViewBox?: string;
};

const HERO_SCENE_DATA: HeroSceneData[] = [
  {
    key: 'together',
    title: 'Spring launch',
    tabs: [
      { name: 'Pages', color: '#10b981', active: true },
      { name: 'Journal', color: '#0ea5e9' },
    ],
    shared: true,
  },
];

export function heroSceneData(key: HeroSceneKey): HeroSceneData {
  return HERO_SCENE_DATA.find((scene) => scene.key === key)!;
}
