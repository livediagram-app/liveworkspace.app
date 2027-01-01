import { describeParticipantsOverAccounts } from '@liveworkspace/api-core/testing/participants-accounts-suite';
import { automaticPresenceColour } from '@liveworkspace/settings/presence';
import { __forgetProfiles } from '../accounts/profiles';
import { fakeAccounts } from '../test-accounts';
import { handleParticipants } from './participants';
import { makeTestRouteContext } from './test-route-context';

describeParticipantsOverAccounts({
  handleParticipants,
  makeTestRouteContext,
  fakeAccounts,
  forgetProfiles: __forgetProfiles,
  automaticPresenceColour,
});
