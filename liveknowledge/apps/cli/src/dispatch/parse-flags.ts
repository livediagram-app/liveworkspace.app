// A verb's words and flags into its input (blueprint "One command" step 2): @liveworkspace/cli-kit's parser, its
// usage errors naming the liveknowledge command.

import type { Verb } from '@liveknowledge/agent-verbs';
import { parseVerbArgs as parseIn } from '@liveworkspace/cli-kit/parse-verb-args';
import { PRODUCT } from '../product';

export const parseVerbArgs = (verb: Verb, words: readonly string[]): unknown =>
  parseIn(PRODUCT.name, verb, words);
