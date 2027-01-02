import type { ComponentType } from 'react';
import { ActionsScene } from './actions';
import { AiHelpScene } from './ai-help';
import { AssistantsScene } from './assistants';
import { AutomationsScene } from './automations';
import { CatchupScene } from './catchup';
import { FilesScene } from './files';
import { JourneysScene } from './journeys';
import { PerformanceScene } from './performance';
import { ReviewScene } from './review';
import { SharingScene } from './sharing';
import { TimelineScene } from '@livemanage/ui/scene/timeline';
import { YearScene } from './year';

const SCENES = {
  timeline: TimelineScene,
  catchups: CatchupScene,
  performance: PerformanceScene,
  reviews: ReviewScene,
  year: YearScene,
  journeys: JourneysScene,
  actions: ActionsScene,
  files: FilesScene,
  sharing: SharingScene,
  automations: AutomationsScene,
  'ai-help': AiHelpScene,
  assistants: AssistantsScene,
} satisfies Record<string, ComponentType>;

export type SceneKey = keyof typeof SCENES;

/** One feature's screen, beside its beat and on its page. */
export function FeatureScene({ scene }: { scene: SceneKey }) {
  const Drawn = SCENES[scene];
  return <Drawn />;
}
