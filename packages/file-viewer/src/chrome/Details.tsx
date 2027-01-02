'use client';

// What is known of the file shown, and who can open it (liveworkspace/docs/specs/006-media/file-viewer.md "What it
// shows"): a panel at the right, always open on a very wide window, and a sheet on a phone.
import { HeaderCloseWell } from '@liveworkspace/ui';
import { useLayer, type OpenedFacts } from '../frame';
import type { ViewerFile } from '../types';
import { factsOf } from '../words';
import { Sheet } from './Sheet';
import { UsersIcon } from './glyphs';

function Facts({ file, opened }: { file: ViewerFile; opened: OpenedFacts }) {
  return (
    <>
      <dl className="m-0 flex flex-col">
        {factsOf(file, opened).map(({ label, value }, i) => (
          <div
            key={label}
            className={`flex items-baseline justify-between gap-4 py-2.5 text-[13px] ${i ? 'border-t border-white/10' : ''}`}
          >
            <dt className="shrink-0 text-white/65">{label}</dt>
            <dd className="m-0 min-w-0 text-right font-medium text-white [overflow-wrap:anywhere]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {file.openTo ? (
        <div className="mt-4 border-t border-white/10 pt-4">
          <h4 className="m-0 mb-2.5 text-[13px] font-semibold text-white">Who Can Open It</h4>
          <p className="m-0 flex items-center gap-2.5 text-[13px] text-white/80">
            <UsersIcon aria-hidden className="shrink-0" />
            <span className="min-w-0">{file.openTo}</span>
          </p>
        </div>
      ) : null}
    </>
  );
}

export function DetailsSheet({
  file,
  opened,
  onClose,
}: {
  file: ViewerFile;
  opened: OpenedFacts;
  onClose: () => void;
}) {
  return (
    <Sheet title="Details" onClose={onClose}>
      <div className="overflow-y-auto px-5 pb-6">
        <Facts file={file} opened={opened} />
      </div>
    </Sheet>
  );
}

export function DetailsPanel({
  file,
  opened,
  onClose,
}: {
  file: ViewerFile;
  opened: OpenedFacts;
  /** Absent: it is always open. */
  onClose?: () => void;
}) {
  useLayer(onClose !== undefined, () => onClose?.());
  return (
    <aside
      aria-label="Details"
      className="w-[300px] shrink-0 overflow-y-auto border-l border-white/10 bg-slate-900 p-6 lg:w-[360px]"
    >
      <div className="mb-3 flex items-center">
        <h3 className="m-0 flex-1 text-[15px] font-semibold text-white">Details</h3>
        {onClose ? (
          <span className="-my-3 -mr-2">
            <HeaderCloseWell closeLabel="Close Details" onClose={onClose} tone="dark" />
          </span>
        ) : null}
      </div>
      <Facts file={file} opened={opened} />
    </aside>
  );
}
