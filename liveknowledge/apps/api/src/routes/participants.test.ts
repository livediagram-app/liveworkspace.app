import { describeParticipants } from '@liveworkspace/api-core/testing/participants-suite';
import { expect, vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';

const { db } = vi.hoisted(() => ({
  db: {
    getParticipant: vi.fn(),
    participantPicture: vi.fn(),
    saveParticipant: vi.fn(),
  },
}));
// The profile itself is the accounts Worker's (person/profiles.ts, tested on its own).
vi.mock('../person/profiles', () => db);

import { handleParticipants } from './participants';

describeParticipants({
  handleParticipants,
  makeTestRouteContext,
  readProfile: db.getParticipant,
  saveProfile: db.saveParticipant,
  picture: {
    arrange: (profile, picture) => {
      db.participantPicture.mockReset();
      db.getParticipant.mockResolvedValue(profile);
      db.participantPicture.mockResolvedValue(picture);
    },
    // Asked for once: for the signed-in reader alone.
    check: () => expect(db.participantPicture).toHaveBeenCalledTimes(1),
  },
  keepsNone: false,
});
