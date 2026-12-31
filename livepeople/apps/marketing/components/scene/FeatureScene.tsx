import type { ComponentType } from 'react';
import { AssistantsScene } from './assistants';
import { AutomationsScene } from './automations';
import { CatchupScene } from './catchup';
import { DashboardScene } from './dashboard';
import { PerformanceScene } from './performance';
import { ReviewScene } from './review';
import { SharingScene } from './sharing';
import { TimelineScene } from '@livepeople/ui/scene/timeline';
import { YearScene } from './year';

const SCENES = {
  timeline: TimelineScene,
  catchups: CatchupScene,
  performance: PerformanceScene,
  reviews: ReviewScene,
  year: YearScene,
  dashboard: DashboardScene,
  sharing: SharingScene,
  automations: AutomationsScene,
  assistants: AssistantsScene,
} satisfies Record<string, ComponentType>;

export type SceneKey = keyof typeof SCENES;

/** One feature's screen, beside its beat and on its page. */
export function FeatureScene({ scene }: { scene: SceneKey }) {
  const Drawn = SCENES[scene];
  return <Drawn />;
}
