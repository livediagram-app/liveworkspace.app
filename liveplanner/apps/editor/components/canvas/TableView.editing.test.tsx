// @vitest-environment jsdom
import { describeTableEditing } from '@liveworkspace/workbench/lib/testing/table-view-suite';
import { TableView } from './TableView';

describeTableEditing(TableView, { animates: false });
