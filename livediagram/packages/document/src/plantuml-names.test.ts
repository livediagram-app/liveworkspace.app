import { describe, expect, it } from 'vitest';
import { readPlantUml } from './plantuml';

const ok = (body: string) => {
  const read = readPlantUml(`@startuml\n${body}\n@enduml\n`);
  if (!read.ok) throw new Error(read.error);
  return read;
};

describe('readPlantUml: names like a built-in', () => {
  // `constructor` is a name every JavaScript object answers to: here it is a line and a stereotype like any other.
  it('reads on past a line or a stereotype named constructor', () => {
    const read = ok('constructor\nactor User\n(Login) <-- User');
    expect(read.kind).toBe('component');
    expect(JSON.stringify(read)).toContain('Login');
    expect(ok('state One <<constructor>>\nOne --> Two').kind).toBe('component');
  });
});
