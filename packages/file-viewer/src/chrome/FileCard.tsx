'use client';

// The card in a file's place (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "When it can't be
// shown"): a file with no preview, or one that isn't shown and why, with what can still be done.
import { fileGlyph } from '@liveworkspace/files';
import type { Failure } from '../failure';
import { useFrame } from '../frame';
import type { ViewerFile } from '../types';
import { cardWords, downloadWord, signWord } from '../words';
import { MainButton } from './controls';
import { AgainIcon, DownloadIcon, FILE_ICONS, LockIcon } from './glyphs';

export function FileCard({
  file,
  why,
  onAgain,
}: {
  file: ViewerFile;
  why: Failure | null;
  onAgain: () => void;
}) {
  const { download } = useFrame();
  const words = cardWords(file, why);
  const Sign = why === 'locked' ? LockIcon : FILE_ICONS[fileGlyph(file.name, file.file.group)];
  const sign = signWord(file.name);
  return (
    <div className="absolute inset-0 flex overflow-y-auto px-4 py-4 sm:px-20">
      <section
        aria-label={words.title}
        className="m-auto flex w-full max-w-[440px] flex-col items-center rounded-3xl border border-white/10 bg-slate-900 px-6 py-10 text-center sm:px-10"
      >
        <span
          aria-hidden
          className="relative flex h-28 w-[88px] shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/85"
        >
          <Sign size={38} />
          {sign ? (
            <span className="absolute bottom-3 text-[11px] font-bold leading-4 text-white/70">
              <span className="text-optical-caps [--optical-tracking:0.025em]">{sign}</span>
            </span>
          ) : null}
        </span>
        <h3 className="m-0 mt-6 max-w-full text-[18px] font-semibold leading-6 [overflow-wrap:anywhere]">
          {words.title}
        </h3>
        <p className="m-0 mt-1.5 text-[13.5px] leading-5 text-white/70">{words.line}</p>
        {words.does === 'nothing' ? null : (
          <div className="mt-7">
            {words.does === 'again' ? (
              <MainButton icon={AgainIcon} label="Try Again" onClick={onAgain} />
            ) : (
              <MainButton icon={DownloadIcon} label={downloadWord(file)} onClick={download} />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
