import { describe, expect, it } from 'vitest';
import { plainNumberText } from './number-text';

describe('plainNumberText', () => {
  it.each([
    ['12,5', '12.5'],
    ['-12,34', '-12.34'],
    ['0,125', '0.125'],
    ['1234,567', '1234.567'],
    ['1,234', '1234'],
    ['1,234,567', '1234567'],
    ['1,234.5', '1234.5'],
    ['1,23,456', '123456'],
    ['-12,34,567.5', '-1234567.5'],
    ['1.234,5', '1234.5'],
    ['1.234.567', '1234567'],
    ['1.234', '1.234'],
    ['7.5', '7.5'],
  ])('reads %s as %s where the comma is the thousands mark', (text, plain) => {
    expect(plainNumberText(text)).toBe(plain);
  });

  it.each([
    ['1,234', '1.234'],
    ['1.234', '1234'],
    ['0.125', '0.125'],
    ['1,234,567', '1234567'],
    ['1,234.5', '1234.5'],
  ])('reads %s as %s where the comma is the decimal mark', (text, plain) => {
    expect(plainNumberText(text, true)).toBe(plain);
  });

  it.each(['1,23,4', '1.2.3', '12,34.5', 'nope', ''])('leaves %j as it is', (text) => {
    expect(plainNumberText(text)).toBe(text);
  });
});
