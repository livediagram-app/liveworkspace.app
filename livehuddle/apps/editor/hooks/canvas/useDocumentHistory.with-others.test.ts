import { describeUndoWithOthers } from '@liveworkspace/editor-suites/undo-with-others-suite';
import { applyRoomOpToTabs, remoteRoomOp, remoteTabOp } from '@/app/document/[id]/room-op-apply';
import {
  historyApplyRemoteOp,
  historyCancel,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyTick,
  historyUndo,
} from './useDocumentHistory';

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
