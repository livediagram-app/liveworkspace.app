'use client';

import { useState } from 'react';
import { TextInput, type TextInputProps } from '@liveworkspace/ui';

/**
 * A number field that passes on each number as it is typed, decimals and negatives too. It keeps what is typed as text
 * while the field is edited: turned straight into a number and back, "0.0" read as 0 and lost its point, so 0.05 could
 * not be typed, and a lone minus became a 0 under the caret. A field left empty passes on undefined when `optional`, else
 * nothing. The text goes back to the value on blur, and when the value changes elsewhere.
 */
export function DecimalInput({
  value,
  optional = false,
  onValue,
  onBlur,
  ...rest
}: Omit<TextInputProps, 'type' | 'value' | 'defaultValue' | 'onChange'> & {
  value: number | undefined;
  // Whether the field may be left empty.
  optional?: boolean;
  onValue: (value: number | undefined) => void;
}) {
  // What is typed and the value it stands for: shown only while the value is still that one.
  const [typed, setTyped] = useState<{ text: string; of: number | undefined } | null>(null);
  const own = value === undefined ? '' : String(value);
  return (
    <TextInput
      step="any"
      inputMode="decimal"
      {...rest}
      type="number"
      value={typed && typed.of === value ? typed.text : own}
      onChange={(e) => {
        const text = e.target.value;
        const read = text.trim() === '' ? undefined : Number(text);
        if (read !== undefined && !Number.isFinite(read)) return;
        const n = read === undefined && !optional ? value : read;
        setTyped({ text, of: n });
        if (n !== value) onValue(n);
      }}
      onBlur={(e) => {
        setTyped(null);
        onBlur?.(e);
      }}
    />
  );
}
