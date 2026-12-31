// A live form is locked (docs/specs/030-forms/forms.md "Publishing and the form link", "Agents"; blueprint §15):
// while it takes responses only its settings may change, as they never change what a response means.
import type { FormDefinition } from './model';
import { stable } from './stable-json';

// The settings a live form keeps open to change.
const SETTINGS_KEYS = ['closesAt', 'limit', 'confirmation', 'closedMessage'] as const;

function withoutSettings(form: FormDefinition): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...form };
  for (const key of SETTINGS_KEYS) delete rest[key];
  return rest;
}

// Whether `after` changes anything about `before` but its settings.
export function changesBeyondSettings(before: FormDefinition, after: FormDefinition): boolean {
  return stable(withoutSettings(before)) !== stable(withoutSettings(after));
}
