import { describeTelemetry } from '@liveworkspace/cli-kit/testing/suites/telemetry';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// The usage count (docs/specs/015-api/cli.md "Telemetry"): the suite every product CLI runs, over this CLI.
describeTelemetry({ product: PRODUCT, item: 'document', fakeIo, capabilities, run });
