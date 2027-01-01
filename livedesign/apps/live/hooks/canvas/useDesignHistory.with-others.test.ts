import { describeUndoWithOthers } from '@liveworkspace/editor-suites/undo-with-others-suite';
import { applyRoomOpToTabs, remoteRoomOp, remoteTabOp } from '@/app/design/[id]/room-op-apply';
import {
  historyApplyRemoteOp,
  historyCancel,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyTick,
  historyUndo,
} from './useDesignHistory';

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
