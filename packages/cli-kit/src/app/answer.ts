// What `api` prints (liveworkspace/docs/specs/023-cli/cli.md "Files from `api`"): an answer is text, or a file whose
// bytes go to stdout as they came. Reading a file as text would replace every byte that isn't UTF-8.

import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import type { CliIo } from '../io';

export type TextAnswer = { text: string; status: number };
export type FileAnswer = { bytes: Uint8Array; type: string | null; status: number };

// Every `+xml` type is XML, SVG among them.
const TEXT_TYPE =
  /^(text\/.*|application\/(json|xml|javascript|x-javascript|ecmascript)|[^/]+\/.+\+(json|xml))$/;
// The shape a type must have to be named on a terminal: it is the host's word.
const NAMEABLE_TYPE = /^[\w.+-]+\/[\w.+-]+$/;

export async function readAnswer(res: Response): Promise<TextAnswer | FileAnswer> {
  const { status } = res;
  const type = (res.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  // An error answer is words about what went wrong, whatever it calls itself.
  if (status >= 400 || TEXT_TYPE.test(type)) return { text: await res.text(), status };
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!type) {
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), status };
    } catch {
      return { bytes, type: null, status };
    }
  }
  return { bytes, type: NAMEABLE_TYPE.test(type) ? type : null, status };
}

export const isFileAnswer = (value: unknown): value is FileAnswer =>
  typeof value === 'object' && value !== null && 'bytes' in value;

function sizeOf(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// A word as a shell reads it back unchanged.
const shellWord = (word: string) =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`;

// The flags that only shape text, which a file is never printed with.
const isPrintFlag = (word: string) => /^(--json(=.*)?|-q|--quiet)$/.test(word);

/** Writes a file's bytes to stdout, or refuses: a terminal is never sprayed, and `--json` cannot hold it. */
export async function writeFileAnswer(
  { bytes, type }: FileAnswer,
  { io, name, argv, json }: { io: CliIo; name: string; argv: readonly string[]; json: boolean },
): Promise<void> {
  if (!json && !io.stdoutIsTTY) return io.stdoutBytes(bytes);
  const said = [type, sizeOf(bytes.length)].filter(Boolean).join(', ');
  const command = argv.filter((word) => !isPrintFlag(word)).map(shellWord);
  throw new CliError({
    exit: EXIT.usage,
    code: 'usage',
    message: `That is a file (${said}), not text${json ? ', so --json cannot print it' : ''}`,
    hint: `${[name, ...command].join(' ')} > file`,
  });
}
