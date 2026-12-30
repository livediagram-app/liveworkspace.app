import { describe, expect, it } from 'vitest';
import type { Tab } from '@liveworkspace/document-model';
import { EDIT_REJECTION_CODES } from '../wire';
import {
  EDIT_OPERATION_NAMES,
  formatRejections,
  formatResultLines,
  createEditOperations,
} from './index';
import { testRules } from './fixtures/engine';
import { checkoutFlow, fixedIds } from './fixtures/checkout-flow';
import { applied, refused } from './fixtures/outcomes';
import type { EditOperation } from './types';

const {
  applyEditOperations,
  applyReplace,
  elementFormatText,
  elementKindsText,
  formatResultFooter,
  parseEditOperations,
  validateEditOperation,
  validateEditOperations,
} = createEditOperations<Tab>({
  ...testRules,
  resolveTemplate: () => null,
  closestTemplatesHint: () => '',
  validTemplateKinds: () => 'none',
  buildTemplateTab: (id, name) => ({ id, name, elements: [] }),
  templateOntoTab: (tab) => tab,
});

// The path the api's changeset route takes: the JSON form validated, applied, and answered as text.
describe('the public surface', () => {
  it('validates, applies and answers a changeset', () => {
    const parsed = validateEditOperations([
      { op: 'set', target: 'n3', fields: { label: 'Sign in' } },
      { op: 'rm', target: 'n7' },
    ]);
    expect(parsed).toHaveProperty('operations');
    const { operations } = parsed as { operations: EditOperation[] };
    const outcome = applied(
      applyEditOperations(checkoutFlow(), operations, { makeId: fixedIds() }),
    );
    const footer = formatResultFooter({ dryRun: true, rev: 41, lint: 'lint unavailable' });
    expect([...formatResultLines(outcome.results), footer]).toEqual([
      '~ n3  label "Login"→"Sign in"',
      '- n7  square "Charge card"',
      '- a6  arrow n6→n7 "yes" (pinned to n7)',
      '- a7  arrow n7→n8 (pinned to n7)',
      'dry run · rev 41 · lint unavailable · nothing written',
    ]);
  });

  it('answers a refusal as text', () => {
    const rejection = refused(applyEditOperations(checkoutFlow(), [{ op: 'rm', target: 'n77' }]));
    expect(formatRejections([rejection])[0]).toBe('error target_not_found · op 1');
    expect(formatRejections([rejection]).at(-1)).toBe('nothing was applied');
  });

  it('replaces a tab, and says its own format, by the rules bound', () => {
    const outcome = applyReplace(null, { template: 'x' }, { tabId: 't', name: 'T' });
    expect(refused(outcome).hint).toBe('templates: none');
    expect(elementKindsText()).toContain('appname schema <kind>');
    expect(elementFormatText('sticky')).toContain('sticky: a sticky');
  });

  it('reads one operation, or the line form', () => {
    const rm = { op: 'rm', target: 'n7' };
    expect(validateEditOperation(rm, 1)).toEqual(rm);
    expect(parseEditOperations('rm n7')).toEqual({ operations: [rm] });
  });

  it('keeps the whole vocabulary and the wire codes', () => {
    expect(EDIT_OPERATION_NAMES).toHaveLength(11);
    expect(EDIT_REJECTION_CODES).toContain('element_locked');
  });
});
