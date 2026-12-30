'use client';
// Describe a New One (docs/specs/030-site/section-library.md "The panel"): a line of words sent through AI with the
// library as context; the answer names a kind, a variant and content, inserted like a tile. Without a way to reach AI
// (`useDescribeSender`: an Editor's alone) the field is not drawn.
import { useEffect, useRef, useState } from 'react';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@livesites/ui';
import {
  SECTION_DESCRIBE_MAX as DESCRIBE_MAX_CHARS,
  parseDescribed,
  type DescribedSection,
} from '@livesites/templates/site/describe';
import { useDescribeSender } from './describe-client';
import { PLACEHOLDER } from '../design/placeholder';

const Sparkles = lucideGlyph(lucideSparkles, 16);

const UNREADABLE = 'The answer could not be made into a section. Try other words.';
const FAILED = 'AI could not be reached. Check your connection and try again.';

export function DescribeNewOne({
  disabled,
  onSection,
}: {
  disabled: boolean;
  onSection: (section: DescribedSection) => void;
}) {
  const send = useDescribeSender('section');
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  if (!send) return null;

  const ask = async () => {
    const text = words.trim();
    if (!text || busy) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    try {
      const answer = await send(text, controller.signal);
      const section = parseDescribed(answer, text);
      if (!section) setError(UNREADABLE);
      else {
        onSection(section);
        setWords('');
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error && e.message ? e.message : FAILED);
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  };

  return (
    <form
      className="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
      onSubmit={(e) => {
        e.preventDefault();
        void ask();
      }}
    >
      <label
        htmlFor="site-library-describe"
        className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400"
      >
        {/* The flyout's header already names Describe a New One: the field asks its own question rather than
            repeating the title over it. */}
        What Should the Section Hold?
      </label>
      <div className="flex gap-2">
        <input
          id="site-library-describe"
          value={words}
          maxLength={DESCRIBE_MAX_CHARS}
          disabled={disabled || busy}
          onChange={(e) => setWords(e.target.value)}
          placeholder="A menu with prices in two columns"
          className={`min-h-9 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none ${PLACEHOLDER} focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 disabled:opacity-60 max-md:min-h-11 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100`}
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={disabled || busy || !words.trim()}
          className="max-md:min-h-11"
        >
          <Sparkles />
          {busy ? 'Asking' : 'Ask AI'}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
          {error}
        </p>
      ) : null}
    </form>
  );
}
