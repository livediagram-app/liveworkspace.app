'use client';

import { useTeams } from '../../teams/context';
import { useExtras } from '../extras';

/** Whether the reader's own space has a People tab: where the host can add people to it, and for a guest, who is asked
 *  to make an account there before anyone is added (liveworkspace/docs/specs/003-accounts/own-space.md "Guests"). */
export function useOwnPeople(): boolean {
  const { host } = useTeams();
  const { signedIn, signInHref } = useExtras();
  return Boolean(host?.shareMyWork) || (!signedIn && Boolean(signInHref));
}
