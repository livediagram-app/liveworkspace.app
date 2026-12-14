// Types for upload-models.mjs, for its tests (src/upload-models.test.ts).

export type Environment = 'production' | 'staging' | 'local';
export type ModelEntry = {
  file: string;
  bytes: number;
  sha256: string;
  build?: string;
  pip?: string[];
};
export type Args = { manifest: string; environment: Environment; from: string };
type Fetch = (url: string, init: { method?: string }) => Promise<Response>;
type Exec = (cmd: string, args: string[], opts?: { cwd?: string }) => number;

export const MEDIA_DIR: string;
export const MODEL_FILE: RegExp;
export const BUCKETS: Record<Environment, string>;
export const ORIGINS: { production: string; staging: string };
export function modelUrl(origin: string, file: string): string;
export function parseArgs(argv: string[]): Args;
export function readManifest(text: string): ModelEntry[];
export function sha256(bytes: Uint8Array): string;
export function isPublished(model: ModelEntry, origin: string, doFetch: Fetch): Promise<boolean>;
export function download(
  model: ModelEntry,
  doFetch: Fetch,
  log: (line: string) => void,
): Promise<Uint8Array | null>;
export function build(
  model: ModelEntry,
  manifestDir: string,
  deps: { exec: Exec; log: (line: string) => void },
): Uint8Array | null;
export function putArgs(model: ModelEntry, environment: Environment, file: string): string[];
export function uploadModels(
  args: Args,
  deps?: {
    doFetch?: Fetch;
    exec?: Exec;
    log?: (line: string) => void;
    readText?: (file: string) => string;
  },
): Promise<number>;
export function spawnExec(cmd: string, args: string[], opts?: { cwd?: string }): number;
