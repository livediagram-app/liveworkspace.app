// The page and the Remove Background worker (liveworkspace/docs/specs/011-workbench/blueprints/remove-background.md "Interfaces and
// contracts"). One run a worker: the page sends `start`, the worker answers with stages and download progress, then
// `done` or `failed`, and the page ends it. Cancel ends it early.

export type CutoutFailure =
  'read' | 'download' | 'model' | 'no-subject' | 'no-features' | 'low-memory';

export type CutoutRequest = {
  type: 'start';
  picture: Blob;
  /** The cut-out's longest side at most. */
  maxEdge: number;
  /** The PNG's size at most (the gallery's per-picture cap). */
  maxBytes: number;
  /** ONNX Runtime threads: more than one only where the page is cross-origin isolated. */
  threads: number;
};

export type CutoutStage = 'preparing' | 'downloading' | 'finding' | 'saving';

export type CutoutResponse =
  | { type: 'stage'; stage: 'preparing' | 'finding' }
  | { type: 'download'; received: number; total: number }
  | {
      type: 'done';
      png: Blob;
      width: number;
      height: number;
      how: 'key' | 'model';
      /** How long the model took, for the next run's estimate; 0 for the key. */
      modelMs: number;
    }
  | { type: 'failed'; reason: CutoutFailure };
