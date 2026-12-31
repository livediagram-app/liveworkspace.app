// `image ls|add|rm|get` (docs/specs/015-api/cli.md "Commands", docs/specs/009-elements/images.md "Agents",
// liveworkspace/docs/specs/023-cli/cli.md "Pictures"): the shared verbs (@liveworkspace/agent-verbs/verbs/image and
// image-get), their examples naming this product's CLI.
import { createImageVerbs } from '@liveworkspace/agent-verbs/verbs/image';
import { createImageGetVerb } from '@liveworkspace/agent-verbs/verbs/image-get';
import { AGENT_PRODUCT } from '../agent-product';
import { resolveDocument } from '../addressing';

export const { imageLs, imageAdd, imageRm } = createImageVerbs(AGENT_PRODUCT, (ctx, input) =>
  resolveDocument(ctx.api, input, ctx.host, ctx.log),
);

export const imageGet = createImageGetVerb({
  cli: AGENT_PRODUCT.cli,
  app: 'liveknowledge.app',
  word: 'knowledgebase',
  resolveItem: (ctx, input) => resolveDocument(ctx.api, input, ctx.host, ctx.log),
});
