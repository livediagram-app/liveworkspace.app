import { describeClosedAccountRules } from '@liveworkspace/api-kit/testing/closed-account-suite';
import { sqliteD1 } from '../../test-sqlite-d1';
import { anonymiseDocument } from '../document-anonymise';

// Taking a closed account off the rules: the suite every product's api runs.
describeClosedAccountRules({ sqliteD1, anonymise: anonymiseDocument });
