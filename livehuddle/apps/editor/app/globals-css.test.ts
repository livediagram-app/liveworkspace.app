import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeGlobalsCss } from '@liveworkspace/workbench/lib/testing/globals-css';

describeGlobalsCss(readFileSync(join(__dirname, 'globals.css'), 'utf8'), { frameLayout: false });
