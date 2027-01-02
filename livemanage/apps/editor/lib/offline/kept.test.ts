import { describe, expect, it } from 'vitest';
import { APP_ITEMS } from '@liveworkspace/sites';
import { OFFLINE_STORE } from './kept';

describe('the store people are kept in', () => {
  it('is the one the sites registry names, which the Explorer deletes from', () => {
    expect(OFFLINE_STORE).toEqual(APP_ITEMS.livemanage.offlineStore);
  });
});
