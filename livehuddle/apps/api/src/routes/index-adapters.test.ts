import { describeIndexAdapters } from '@liveworkspace/api-core/testing/index-adapters-suite';
import { handleFolders } from './folders';
import { handleDocumentIndexRoutes, handleDocumentList } from './document-index-routes';
import { handleShare } from './share';
import { handleTeams } from './teams';
import { handleTrash } from './trash';

describeIndexAdapters({
  item: 'document',
  handleFolders,
  handleItemIndexRoutes: handleDocumentIndexRoutes,
  handleItemList: handleDocumentList,
  handleShare,
  handleTeams,
  handleTrash,
  room: 'DOCUMENT_ROOM',
  refusesShareBody: true,
  linkRole: 'participate',
  linkFields: { purpose: 'share' },
  roomAnswersShare: true,
  app: 'livehuddle',
});
