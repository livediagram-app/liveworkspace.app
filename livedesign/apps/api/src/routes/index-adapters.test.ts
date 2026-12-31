import { describeIndexAdapters } from '@liveworkspace/api-core/testing/index-adapters-suite';
import { handleFolders } from './folders';
import { handleDesignIndexRoutes, handleDesignList } from './design-index-routes';
import { handleShare } from './share';
import { handleTeams } from './teams';
import { handleTrash } from './trash';

describeIndexAdapters({
  item: 'design',
  handleFolders,
  handleItemIndexRoutes: handleDesignIndexRoutes,
  handleItemList: handleDesignList,
  handleShare,
  handleTeams,
  handleTrash,
  room: 'DESIGN_ROOM',
  refusesShareBody: true,
  app: 'livedesign',
});
