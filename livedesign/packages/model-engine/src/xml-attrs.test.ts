import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { attrs } from './xml-attrs';

describe('attrs', () => {
  it('reads names and values, dropping a namespace prefix', () => {
    expect(attrs('<object id="1" p:UUID = "ab-c" type="model" name="">')).toEqual({
      id: '1',
      UUID: 'ab-c',
      type: 'model',
      name: '',
    });
  });

  it('reads the characters a value escapes', () => {
    expect(attrs('name="Nuts &amp; &quot;Bolts&quot; &#x2014;&#65; &nope; &amp;lt;"')).toEqual({
      name: 'Nuts & "Bolts" \u2014A &nope; &lt;',
    });
  });

  it('reads a value in single quotes, as XML allows', () => {
    expect(attrs(`x='1.5' name='a "b"' y="it's"`)).toEqual({ x: '1.5', name: 'a "b"', y: "it's" });
  });

  it('skips an = with no quoted value and stops at an unclosed quote', () => {
    expect(attrs('a=b c="d" e="f')).toEqual({ c: 'd' });
    expect(attrs('="x" y="z"')).toEqual({ y: 'z' });
  });

  it('reads a hostile tag in linear time', () => {
    const tag = `<${'0'.repeat(200_000)} ${'a='.repeat(50_000)}`;
    const ms = cpuMsOf(() => void attrs(tag));
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
