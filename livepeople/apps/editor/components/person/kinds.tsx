// How each kind of record looks and is called, wherever one is drawn.
import type { RecordDTO } from '@livepeople/api-schema';
import type { RecordKind } from '@livepeople/people';
import type { ReactNode } from 'react';
import { FEELINGS, type Tint } from './bits';
import * as Icon from './icons';

export const KINDS: Readonly<
  Record<RecordKind, { word: string; tint: Tint; icon: (size: number) => ReactNode }>
> = {
  catchup: { word: 'Catchup', tint: 'own', icon: (size) => <Icon.Catchup size={size} /> },
  performance: { word: 'Performance', tint: 'blue', icon: (size) => <Icon.Award size={size} /> },
  meeting: { word: 'Meeting', tint: 'teal', icon: (size) => <Icon.Meeting size={size} /> },
  journey: { word: 'Journey', tint: 'own', icon: (size) => <Icon.Journey size={size} /> },
  action: { word: 'Action', tint: 'blue', icon: (size) => <Icon.Actions size={size} /> },
  comment: { word: 'Comment', tint: 'slate', icon: (size) => <Icon.Comment size={size} /> },
};

/** Good performance is green and bad orange, wherever a record's disc is drawn. */
export const discTint = (record: RecordDTO['record']): Tint =>
  record.kind === 'performance' ? (record.good ? 'good' : 'bad') : KINDS[record.kind].tint;

export const discIcon = (record: RecordDTO['record'], size: number): ReactNode =>
  record.kind === 'performance' && !record.good ? (
    <Icon.Flag size={size} />
  ) : (
    KINDS[record.kind].icon(size)
  );

/** What a list calls one record. */
export const titleOf = (record: RecordDTO['record']): string => {
  switch (record.kind) {
    case 'catchup':
      return record.sentiment ? `Catchup, ${FEELINGS[record.sentiment].word}` : 'Catchup';
    case 'comment':
      return record.text;
    case 'action':
      return record.actions[0].text;
    default:
      return record.title;
  }
};
