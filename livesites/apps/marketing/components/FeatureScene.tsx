import { SiteScene, type SceneKey } from './site-scene/SiteScene';

// One feature's scene, for a landing beat or a feature category page's hero (docs/specs/019-marketing/
// marketing-site.md "Scenes"): the site editor at work on that feature, playing once as it comes into view.
export function FeatureScene({ scene }: { scene: SceneKey }) {
  return <SiteScene scene={scene} play="view" />;
}
