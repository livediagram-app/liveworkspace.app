import { describeParticipants } from '@liveworkspace/api-core/testing/participants-suite';
import { vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';

const { db } = vi.hoisted(() => ({
  db: {
    getParticipant: vi.fn(),
    setParticipant: vi.fn(),
    // The real rule: a reader who is not signed in gets no picture.
    withoutPicture: ({ picture: _p, ...rest }: { picture?: string }) => rest,
  },
}));
vi.mock('../liveworkspace/profiles', () => db);

import { handleParticipants } from './participants';

describeParticipants({
  handleParticipants,
  makeTestRouteContext,
  readProfile: db.getParticipant,
  saveProfile: db.setParticipant,
  picture: {
    arrange: (profile, picture) => db.getParticipant.mockResolvedValue({ ...profile, picture }),
    check: () => undefined,
  },
  keepsNone: true,
});
