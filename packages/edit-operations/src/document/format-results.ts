// The text of a changeset's answer (blueprint "Result lines", EO43, EO44): the lines are one copy for every product;
// the footer names the product's revert command.

import { createFormatResultFooter } from '../format-results';
import type { ResultFooter } from './types';

export { formatResultLines, formatValue } from '../format-results';

export const resultFooterFor = (app: string) =>
  createFormatResultFooter<ResultFooter>(
    (footer) => `${app} changeset revert ${footer.documentId} ${footer.changesetId}`,
  );
