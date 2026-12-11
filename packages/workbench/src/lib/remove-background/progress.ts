// The Remove Background bar's fraction (liveworkspace/docs/specs/011-workbench/blueprints/remove-background.md "Performance and
// limits"): each stage owns a span of the bar, so it only ever moves forward. Preparing 0 to 0.05, downloading 0.05 to
// 0.75 by bytes, finding up to 0.95 by the time the last run took here, saving 0.95 to 1. Pure.
import type { CutoutStage } from './protocol';

/** The finding stage's estimate before this device has run the model once. */
export const DEFAULT_ESTIMATE_MS = 6000;

export type StageState = {
  stage: CutoutStage;
  received?: number;
  total?: number;
  /** Milliseconds since finding began. */
  elapsedMs?: number;
  estimateMs?: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

export function stageProgress(s: StageState): number {
  switch (s.stage) {
    case 'preparing':
      return 0.02;
    case 'downloading':
      return 0.05 + 0.7 * clamp01((s.received ?? 0) / (s.total || 1));
    case 'finding': {
      const estimate = s.estimateMs && s.estimateMs > 0 ? s.estimateMs : DEFAULT_ESTIMATE_MS;
      // Never full before it is done: the fill slows as it nears the end of its span.
      const t = clamp01((s.elapsedMs ?? 0) / estimate);
      return 0.75 + 0.2 * (1 - Math.pow(1 - t, 2)) * 0.98;
    }
    case 'saving':
      return 0.97;
  }
}

// Megabytes of a million bytes, as the spec and help say the model's size (47 MB).
const MB = 1_000_000;

/** The words for a stage, as the bar says them. */
export function stageWords(s: StageState): string {
  switch (s.stage) {
    case 'preparing':
      return 'Preparing the picture…';
    case 'downloading':
      return `Downloading the background remover, ${Math.round((s.received ?? 0) / MB)} of ${Math.round(
        (s.total ?? 0) / MB,
      )} MB`;
    case 'finding':
      return 'Finding the subject…';
    case 'saving':
      return 'Saving the cut-out…';
  }
}
