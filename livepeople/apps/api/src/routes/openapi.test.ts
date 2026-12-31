import { expect, it } from 'vitest';
import { readRecord, readReview } from '@livepeople/people';
import { OPERATIONS, RECORDS, REVIEW } from './openapi';

const fieldsOf = (schema: { properties?: unknown }) => Object.keys(schema.properties ?? {}).sort();

it('describes each kind of record by the fields it has', () => {
  for (const [kind, schema] of Object.entries(RECORDS)) {
    const read = readRecord({ kind, date: '2026-12-01', title: 'T', text: 'T', good: true });
    expect(read.ok && Object.keys(read.record).sort()).toEqual(fieldsOf(schema));
  }
});
it('describes a review by the fields it has', () => {
  const read = readReview({ start: '2026-01-01', end: '2026-02-01' });
  expect(read.ok && Object.keys(read.review).sort()).toEqual(fieldsOf(REVIEW));
});
it('lists each operation once', () => {
  const named = OPERATIONS.map(([method, path]) => `${method} ${path}`);
  expect(new Set(named).size).toBe(named.length);
});
