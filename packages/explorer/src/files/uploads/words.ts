// What the uploads panel says (one-explorer.md "The uploads panel").

import { fileSize } from '@liveworkspace/files';
import type { UploadRow, UploadSnapshot } from './queue';

const files = (n: number) => `${n} ${n === 1 ? 'File' : 'Files'}`;

export type UploadsSummary = {
  title: string;
  sub: string;
  tone: 'going' | 'ok' | 'bad';
  /** How much of everything has gone, 0 to 100, while any is on its way. */
  percent: number | null;
};

const sendable = (row: UploadRow) => row.state !== 'too_large' && row.state !== 'full';

/** "To Site Photos", or "To Site Photos and 1 more" for files sent to several places. */
function placesLine(rows: readonly UploadRow[]): string {
  const names = new Map(rows.map((r) => [`${r.place.teamId} ${r.place.folderId}`, r.place.name]));
  const [first = ''] = names.values();
  return names.size > 1 ? `To ${first} and ${names.size - 1} more` : `To ${first}`;
}

export function summaryOfUploads({ rows, active }: UploadSnapshot): UploadsSummary {
  const place = placesLine(rows);
  const added = rows.filter((r) => r.state === 'done').length;
  if (active) {
    const going = rows.filter(sendable);
    const total = going.reduce((sum, r) => sum + r.size, 0);
    const sent = going.reduce((sum, r) => sum + (r.state === 'done' ? r.size : r.sent), 0);
    return {
      title: `Uploading ${files(going.length)}`,
      sub: `${place} · ${added} of ${going.length} done`,
      tone: 'going',
      percent: total > 0 ? Math.floor((sent / total) * 100) : 0,
    };
  }
  const missed = rows.length - added;
  if (missed === 0)
    return { title: `${files(added)} Added`, sub: place, tone: 'ok', percent: null };
  const only = (state: UploadRow['state']) =>
    rows.every((r) => r.state === 'done' || r.state === state);
  const how = only('too_large') ? 'Too Large' : only('failed') ? 'Failed' : 'Not Added';
  return {
    title: added === 0 ? `${files(missed)} ${how}` : `${added} Added, ${missed} ${how}`,
    sub: place,
    tone: 'bad',
    percent: null,
  };
}

/** The line under a file's name: how much of it has gone, its size, or why it was not added. */
export function lineOfUpload(row: UploadRow): string {
  switch (row.state) {
    case 'waiting':
      return 'Waiting';
    case 'sending':
      return progressLine(row.sent, row.size);
    case 'done':
      return row.renamed ? 'Renamed, as that name was taken' : fileSize(row.size);
    default:
      return row.why ?? '';
  }
}

/** "24 of 38 MB", "0.6 of 3.4 MB": both in the whole's unit, as the whole says it. */
export function progressLine(sent: number, size: number): string {
  const whole = fileSize(size);
  const [n = '', unit = ''] = whole.split(' ');
  const scale = size > 0 ? Number(n) / size : 0;
  const part = sent * scale;
  const said =
    part < 9.95 && n.includes('.') ? part.toFixed(1).replace(/\.0$/, '') : String(Math.floor(part));
  return `${said} of ${n} ${unit}`;
}
