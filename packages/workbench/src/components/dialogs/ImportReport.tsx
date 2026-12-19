import { useEffect, useRef } from 'react';
import { Button } from '@liveworkspace/ui';

// How an import came across: shown in the Import dialog in place of closing it, once the tab has changed and part
// of the file could not land, or the import has a closing note to give (a PDF's "12 pages imported as pictures.").
// Calm by design: the note, one line per thing left out, and the way forward. Announced as a status; Done takes focus.
export function ImportReport({
  failures,
  summary,
  onDone,
}: {
  failures?: { title: string; message: string }[];
  summary?: string;
  onDone: () => void;
}) {
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    doneRef.current?.focus();
  }, []);

  return (
    <div role="status" data-testid="import-report">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import complete</h3>
      {summary ? (
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200" data-import-summary="">
          {summary}
        </p>
      ) : null}
      {failures && failures.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
          {failures.map((f, i) => (
            <li key={`${i}-${f.title}`} data-import-failure="">
              <span className="font-semibold">{f.title}</span> · {f.message}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-5 flex justify-end">
        <Button ref={doneRef} variant="primary" size="md" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
