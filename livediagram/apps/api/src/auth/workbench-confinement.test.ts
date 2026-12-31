import { describeWorkbenchConfinement } from '@liveworkspace/api-core/testing/workbench-confinement-suite';
import { workbenchRefusal } from './workbench-confinement';

// What a workbench session may reach here.
describeWorkbenchConfinement({ item: 'document', workbenchRefusal, home: true });
