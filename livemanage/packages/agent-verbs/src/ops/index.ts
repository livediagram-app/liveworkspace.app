import type { Op } from '../op';
import * as followUp from './follow-up';
import {
  changeDetails,
  createPerson,
  deletePerson,
  findPersons,
  listStarters,
  listTrash,
  readPersonOp,
  renamePerson,
  restorePerson,
  stylePerson,
} from './people';
import * as records from './records';
import * as reviews from './reviews';

/** Every operation of livemanage's own, in the order help lists them. */
export const OPS: readonly Op[] = [
  findPersons,
  readPersonOp,
  createPerson,
  renamePerson,
  changeDetails,
  stylePerson,
  deletePerson,
  listTrash,
  restorePerson,
  records.addRecord,
  records.changeRecord,
  records.deleteRecord,
  followUp.listActions,
  followUp.finishAction,
  followUp.changeReminders,
  reviews.addReview,
  reviews.changeReview,
  reviews.deleteReview,
  followUp.connectFile,
  followUp.disconnectFile,
  followUp.previewSummary,
  listStarters,
];
