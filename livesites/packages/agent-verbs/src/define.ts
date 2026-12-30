// What a verb is (docs/specs/015-api/blueprints/cli.md "The verb"): the shared shape
// (@liveworkspace/agent-verbs/define). A site is changed by site changes, never against a read, so no copy of one is
// kept.

import type { z } from 'zod';
import type {
  Verb as SharedVerb,
  VerbContext as SharedVerbContext,
} from '@liveworkspace/agent-verbs/define';

export {
  VerbRefusal,
  type CliProjection,
  type VerbBehaviour,
} from '@liveworkspace/agent-verbs/define';

export type VerbContext = SharedVerbContext<never>;

// Inputs are objects: their keys become positionals and flags.
export type Verb<I extends z.ZodObject = z.ZodObject, O extends z.ZodType = z.ZodType> = SharedVerb<
  I,
  O,
  VerbContext
>;

// Keeps the schemas' types flowing into the handler and the renderers.
export function defineVerb<I extends z.ZodObject, O extends z.ZodType>(
  verb: Verb<I, O>,
): Verb<I, O> {
  return verb;
}
