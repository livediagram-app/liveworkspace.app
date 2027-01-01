// Where a person is filed and who may open them: the index's to say (liveworkspace/docs/specs/004-index).
import { createIndexService } from '@liveworkspace/index-app';

export { indexApiUrl } from '@liveworkspace/index-app';
export type { GrantCaller, ItemGrant } from '@liveworkspace/index-app';

export const INDEX_APP = 'livemanage' as const;
export const indexService = createIndexService(INDEX_APP);
