// Whether a diagram's space has diagrams kept in GitHub (docs/specs/027-repositories/github-diagrams.md "Pro"): the
// subscription's `githubDiagrams` for whoever pays for the diagram, never for who connected the repository. A service
// that can't say is null, which locks nothing new and unlocks nothing.
import {
  itemPayerScope,
  subscriptionClientOf,
  type ItemHead,
  type OwnerScope,
} from '@liveworkspace/subscription';
import type { Env } from '../types';

/** `space` is whose tier it is: `p:<id>` or `t:<id>`, null for a diagram no account pays for. */
export type Included = { yes: boolean; space: string | null };
export type KeepIncluded = (head: ItemHead) => Promise<Included | null>;

export type KeepTier = {
  /** Pro is on in this deployment: off, everything is included and nothing is asked. */
  on: boolean;
  /** The space a diagram is in. */
  of: KeepIncluded;
  /** A space by its scope. */
  ofScope: (space: OwnerScope) => Promise<Included | null>;
};

/** For one sync or request: each payer is asked once, past what the isolate remembers, so an upgrade a moment ago
 *  counts. */
export function keepIncluded(env: Env): KeepTier {
  const client = subscriptionClientOf(env, 'livediagram.app');
  const asked = new Map<string, Promise<Included | null>>();
  const ofScope = async (space: OwnerScope): Promise<Included | null> => {
    if (!client.enabled) return { yes: true, space };
    let answer = asked.get(space);
    if (!answer) {
      client.forget(space);
      answer = client.confirmedEntitlement(space).then((e) =>
        // An outage past the last answer's day, or a refusal: nothing is known.
        e === 'unknown' ? null : { yes: e === null || e.limits.githubDiagrams, space },
      );
      asked.set(space, answer);
    }
    return answer;
  };
  return {
    on: client.enabled,
    ofScope,
    of: async (head) => {
      const space = itemPayerScope(head);
      // Nobody's or a guest's: Free's limits.
      return space === null ? { yes: !client.enabled, space } : ofScope(space);
    },
  };
}
