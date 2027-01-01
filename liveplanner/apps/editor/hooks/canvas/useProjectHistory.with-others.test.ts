import { describeUndoWithOthers } from '@liveworkspace/editor-suites/undo-with-others-suite';
import { applyRoomOpToTabs, remoteRoomOp, remoteTabOp } from '@/app/project/[id]/room-op-apply';
import {
  historyApplyRemoteOp,
  historyCancel,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyTick,
  historyUndo,
} from './useProjectHistory';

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
