import { describeIndexAdapters } from '@liveworkspace/api-core/testing/index-adapters-suite';
import { handleFolders } from './folders';
import { handleSiteIndexRoutes, handleSiteList } from './site-index-routes';
import { handleShare } from './share';
import { handleTeams } from './teams';
import { handleTrash } from './trash';

describeIndexAdapters({
  item: 'site',
  handleFolders,
  handleItemIndexRoutes: handleSiteIndexRoutes,
  handleItemList: handleSiteList,
  handleShare,
  handleTeams,
  handleTrash,
  room: 'SITE_ROOM',
  refusesShareBody: true,
  app: 'livesites',
});
