// A number as a spreadsheet or a person writes it, made plain for `Number` (each product's
// docs/specs/009-elements/pie-chart.md "CSV import", sankey.md "Or type them"): one copy for every reader of chart data.
// Signs, spaces, currency and percent are the caller's to take off first. Pure.

const COMMA_GROUPS_POINT = /^[+-]?\d+(?:,\d{3})+\.\d*$/;
const DOT_GROUPS_COMMA = /^[+-]?\d+(?:\.\d{3})+,\d*$/;
// A leading zero is never a thousands group: `0,125` is an eighth, not 125.
const COMMA_GROUPS = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+$/;
const DOT_GROUPS = /^[+-]?[1-9]\d{0,2}(?:\.\d{3})+$/;
// Lakhs and crores, grouped in twos before the last three: `1,23,456`, `12,34,567.5`.
const INDIAN_GROUPS = /^[+-]?[1-9]\d?(?:,\d{2})+,\d{3}(?:\.\d*)?$/;
const DECIMAL_COMMA = /^[+-]?(?:\d+,\d*|,\d+)$/;

/**
 * `text` with its thousands separators taken off and its decimal mark a `.`: with both marks the last is the decimal
 * one, a mark repeated is a thousands separator, and a lone one is whatever only it can be (`12,5` and `0,125` are
 * decimals). `1,234` and `1.234` can be either: a comma is then thousands and a dot the decimal point, or the other way
 * round when `decimalComma` says the text comes from where the comma is the decimal mark. Anything else is unchanged.
 */
export function plainNumberText(text: string, decimalComma = false): string {
  if (INDIAN_GROUPS.test(text)) return text.replace(/,/g, '');
  const comma = text.lastIndexOf(',');
  const dot = text.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    if (COMMA_GROUPS_POINT.test(text)) return text.replace(/,/g, '');
    if (DOT_GROUPS_COMMA.test(text)) return text.replace(/\./g, '').replace(',', '.');
    return text;
  }
  if (comma >= 0) {
    const repeated = text.indexOf(',') !== comma;
    if (COMMA_GROUPS.test(text) && (repeated || !decimalComma)) return text.replace(/,/g, '');
    return DECIMAL_COMMA.test(text) ? text.replace(',', '.') : text;
  }
  if (dot >= 0) {
    const repeated = text.indexOf('.') !== dot;
    if (DOT_GROUPS.test(text) && (repeated || decimalComma)) return text.replace(/\./g, '');
  }
  return text;
}
