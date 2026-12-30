// The verbs as the shared CLI runs them (@liveworkspace/agent-verbs/define): any product's, with its own read copies in
// the context it hands them.

import type { Verb, VerbContext } from '@liveworkspace/agent-verbs/define';
import type { ReadCopies } from '@liveworkspace/agent-verbs/copies';
import type { z } from 'zod';

export type CopiesContext<Tab> = VerbContext<ReadCopies<Tab>>;

// oxlint-disable-next-line typescript/no-explicit-any -- a product's context is its own; the CLI only passes it on.
export type AnyVerb = Verb<z.ZodObject, z.ZodType, any>;
