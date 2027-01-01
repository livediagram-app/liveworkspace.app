import { describeUndoWithOthers } from '@liveworkspace/editor-suites/undo-with-others-suite';
import { applyRoomOpToTabs, remoteRoomOp, remoteTabOp } from '@/app/site/[id]/room-op-apply';
import {
  historyApplyRemoteOp,
  historyCancel,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyTick,
  historyUndo,
} from './useSiteHistory';

describeUndoWithOthers({
  historyApplyRemoteOp,
  historyCancel,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyTick,
  historyUndo,
  applyRoomOpToTabs,
  remoteRoomOp,
  remoteTabOp,
});
