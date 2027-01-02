import { expect, it } from 'vitest';
import { newDetails, readRecord, readReview, REVIEW_STATUSES } from '@livemanage/people';
import { DETAILS, OPERATIONS, RECORDS, REVIEW } from './openapi';

const fieldsOf = (schema: { properties?: unknown }) => Object.keys(schema.properties ?? {}).sort();

it('describes each kind of record by the fields it has', () => {
  for (const [kind, schema] of Object.entries(RECORDS)) {
    const actions = kind === 'action' ? [{ id: 'a', text: 'T' }] : [];
    const sent = { kind, date: '2026-12-01', title: 'T', text: 'T', good: true, actions };
    const read = readRecord(sent);
    expect(read.ok && Object.keys(read.record).sort()).toEqual(fieldsOf(schema));
  }
});
it('describes a review by the fields it has', () => {
  const read = readReview({ start: '2026-01-01', end: '2026-02-01' });
  expect(read.ok && Object.keys(read.review).sort()).toEqual(fieldsOf(REVIEW));
});
it('describes every detail', () => {
  expect(fieldsOf(DETAILS)).toEqual(Object.keys(newDetails()).sort());
});
it('names the states a review can be sent', () => {
  const body = OPERATIONS.find(([, path]) => path.endsWith('/reviews/{reviewId}'))![3];
  expect(body).toMatchObject({ properties: { status: { enum: REVIEW_STATUSES } } });
});
it('asks for nothing that is not checked, and offers nothing a token is refused', () => {
  for (const [method, , , body] of OPERATIONS)
    if (method === 'delete') expect(body).toBeUndefined();
  expect(OPERATIONS.some(([, path]) => path.endsWith('/share'))).toBe(false);
});
it('lists each operation once', () => {
  const named = OPERATIONS.map(([method, path]) => `${method} ${path}`);
  expect(new Set(named).size).toBe(named.length);
});
