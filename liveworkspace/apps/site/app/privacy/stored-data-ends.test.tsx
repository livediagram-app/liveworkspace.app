// @vitest-environment jsdom
// The Privacy Policy's words for when stored data ends, each true of the code it describes: the All Apps help's usage
// events (apps/help/lib/all-apps-usage.ts), the extension at a sign-out (apps/extension/src/background/kept.ts),
// automation messages, a card's status moves and a closed account's Offline notes (apps/index/src
// automation-step-notices.ts, card-notices.ts, offline-pointers.ts).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Privacy from './page';

const said = () =>
  (
    new DOMParser()
      .parseFromString(renderToStaticMarkup(<Privacy />), 'text/html')
      .querySelector('main')?.textContent ?? ''
  ).replace(/\s+/g, ' ');

describe('the Privacy Policy on when stored data ends', () => {
  it.each([
    'The help centre on liveworkspace.app follows the same setting when you are signed in',
    'Versions that are told of the sign-out delete both at once',
    'it does so when it next starts',
    'Earlier versions delete the previews soon after',
    'shows for 30 days, and a daily clean-up then deletes it',
    'Closing your account deletes it at once',
    'A plan card’s status moves leave its assignees’ Inbox after 30 days too, but stay stored with the plan',
  ])('says: %s', (words) => expect(said()).toContain(words));

  it.each([
    'goes by those two browser settings alone',
    // The copy in the store is the old one until the next Extension Release, so "current" would not be true of it.
    'current version deletes',
    'is kept with the item. A space',
    'messages stay with the item',
    'lapses by itself after you close your account',
  ])('no longer says: %s', (words) => expect(said()).not.toContain(words));
});
