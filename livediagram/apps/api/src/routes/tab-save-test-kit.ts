import { tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { elementFingerprint, type Element } from '@livediagram/document';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// What the tab save's tests share (the whole-tab PUT's and the delta save's).

export { OWNER } from '@liveworkspace/api-core/testing/tab-save-kit';

export const tabKit = tabSaveKit<SqliteD1, Element>({
  item: 'document',
  handleItems: handleDocuments,
  makeTestRouteContext,
  sqliteD1,
  shape: 'square',
  elementFingerprint,
});
export const { box, call, grantAt, recordAdd, revOf, save, stored } = tabKit;
export const documentWith = tabKit.itemWith;
