import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { backgroundArgs, nodeIo, openerFor, runToolBytes } from './node-io';

// The real loopback server (sign-in's callback). A browser keeps a preconnected or keep-alive socket open to
// it after the callback; closing must end those too, or the command never exits until the tab is closed.
describe('the loopback server', () => {
  it('ends open connections when closed, so the process can exit', async () => {
    const loopback = await nodeIo().listenLoopback();
    const idle = connect(loopback.port, '127.0.0.1');
    // The server ends it by destroying the socket, which the client may see as a reset: expected.
    idle.on('error', () => {});
    await new Promise<void>((resolve) => idle.once('connect', () => resolve()));
    const ended = new Promise<void>((resolve) => idle.once('close', () => resolve()));
    // Closing destroys the connection, which this end may see as a reset: that is the ending, not a failure.
    idle.on('error', () => {});

    loopback.close();

    await expect(ended).resolves.toBeUndefined();
  });
});

// A process manager stops a long command (`watch`) with SIGTERM as often as with SIGINT; both end it cleanly.
describe('interrupts', () => {
  it.each(['SIGINT', 'SIGTERM'] as const)('hears %s, once, until released', (signal) => {
    let heard = 0;
    const release = nodeIo().onInterrupt(() => void heard++);

    process.emit(signal);
    process.emit(signal);
    release();

    expect(heard).toBe(1);
    expect(process.listenerCount('SIGINT') + process.listenerCount('SIGTERM')).toBe(0);
  });
});

// Opening the sign-in URL (CLI34): never through a shell, so `&` in the query is a character, not a command.
describe('backgroundArgs', () => {
  it('runs the same entry with the same node flags, or nothing without an entry', () => {
    expect(backgroundArgs('/bin/example', ['--no-warnings'], ['--check'])).toEqual([
      '--no-warnings',
      '/bin/example',
      '--check',
    ]);
    expect(backgroundArgs(undefined, [], ['--check'])).toBeNull();
  });
});

describe('openerFor', () => {
  const url = 'https://example.app/oauth/authorize?a=1&b=2&calc.exe';

  it('hands Windows the URL as one rundll32 argument, never cmd', () => {
    expect(openerFor('win32', url)).toEqual(['rundll32', ['url.dll,FileProtocolHandler', url]]);
  });

  it('uses open on macOS and xdg-open elsewhere', () => {
    expect(openerFor('darwin', url)).toEqual(['open', [url]]);
    expect(openerFor('linux', url)).toEqual(['xdg-open', [url]]);
  });

  it('opens nothing that is not an http(s) URL', () => {
    expect(openerFor('win32', 'file:///C:/Windows/System32/calc.exe')).toBeNull();
    expect(openerFor('linux', '--help')).toBeNull();
  });
});

describe('runTool and a git hook environment', () => {
  const show = ['-e', 'process.stdout.write(process.env.GIT_DIR ?? "unset")'];

  it('keeps GIT_DIR for a command that is not git', async () => {
    process.env.GIT_DIR = '/hook/repo';
    try {
      const run = await nodeIo().runTool(process.execPath, show, '');
      expect(run).toEqual({ code: 0, stdout: '/hook/repo' });
    } finally {
      delete process.env.GIT_DIR;
    }
  });

  it('strips GIT_DIR for git, so it answers for the directory it is asked about', async () => {
    process.env.GIT_DIR = '/hook/repo/.git';
    try {
      const run = await nodeIo().runTool('git', ['rev-parse', '--git-dir'], '');
      expect(run?.stdout.trim()).not.toBe('/hook/repo/.git');
    } finally {
      delete process.env.GIT_DIR;
    }
  });
});

describe('runToolBytes', () => {
  const write = ['-e', 'process.stdout.write(Buffer.from([0x89, 0x50, 0, 0xff]))'];

  it('gives the bytes a tool wrote, which text would change', async () => {
    const run = await runToolBytes(process.execPath, write, '');
    expect(run?.code).toBe(0);
    expect([...run!.stdout]).toEqual([0x89, 0x50, 0, 0xff]);
  });

  it('answers null for a tool that is not there, as runTool does', async () => {
    expect(await runToolBytes('no-such-tool-here', [], '')).toBeNull();
    expect(await nodeIo().runTool('no-such-tool-here', [], '')).toBeNull();
  });
});

describe('reading a file', () => {
  it('leaves out the byte order mark a Windows editor put first', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'node-io-'));
    try {
      const path = join(dir, 'graph.json');
      await writeFile(path, '\uFEFF{"nodes":[]}');
      expect(await nodeIo().files.read(path)).toBe('{"nodes":[]}');
      expect(await nodeIo().files.read(join(dir, 'none'))).toBeNull();
    } finally {
      await rm(dir, { recursive: true });
    }
  });
});

describe('reading the input', () => {
  it('leaves out the byte order mark PowerShell puts first when it pipes', async () => {
    const real = Object.getOwnPropertyDescriptor(process, 'stdin')!;
    const pipe = async (...chunks: Buffer[]) => {
      Object.defineProperty(process, 'stdin', { ...real, get: () => Readable.from(chunks) });
      try {
        return await nodeIo().readStdin();
      } finally {
        Object.defineProperty(process, 'stdin', real);
      }
    };
    const mark = Buffer.from('\uFEFF');
    expect(await pipe(mark, Buffer.from('{"nodes":[]}'))).toBe('{"nodes":[]}');
    // The mark itself may arrive in two pieces.
    expect(await pipe(mark.subarray(0, 1), mark.subarray(1), Buffer.from('é'))).toBe('é');
    expect(await pipe(Buffer.from('plain'))).toBe('plain');
  });
});

// A file from `api` is written through the process's own stdout, and the command waits until it is taken.
describe('stdoutBytes', () => {
  it('hands the bytes to stdout untouched and resolves once they are taken', async () => {
    let taken: (() => void) | undefined;
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(((
      _: unknown,
      done: () => void,
    ) => {
      taken = done;
      return false;
    }) as typeof process.stdout.write);
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    let resolved = false;
    const written = nodeIo()
      .stdoutBytes(bytes)
      .then(() => (resolved = true));
    await Promise.resolve();
    expect(write.mock.calls[0]![0]).toBe(bytes);
    expect(resolved).toBe(false);
    taken!();
    await written;
    expect(resolved).toBe(true);
    write.mockRestore();
  });
});
