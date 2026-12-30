import { describe, expect, it } from 'vitest';
import { withTelemetry } from './config-file';

describe('withTelemetry', () => {
  it("replaces a top-level setting in place and leaves a table's alone", () => {
    expect(withTelemetry('telemetry = true\ndefault_profile = "w"\n', false)).toBe(
      'telemetry = false\ndefault_profile = "w"\n',
    );
    expect(withTelemetry('[profiles.x]\ntelemetry = true', false)).toBe(
      'telemetry = false\n[profiles.x]\ntelemetry = true\n',
    );
    expect(withTelemetry('', true)).toBe('telemetry = true\n');
  });
});
