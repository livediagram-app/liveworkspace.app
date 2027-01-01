// What this CLI calls its item, for the commands @liveworkspace/cli-kit keeps over one (docs/specs/015-api/blueprints/cli.md).

import { cliItem } from '@liveworkspace/cli-kit/item/item';
import { PRODUCT } from './product';

export const ITEM = cliItem(PRODUCT, 'document', 'documents', { word: 'document', arg: 'doc' });
