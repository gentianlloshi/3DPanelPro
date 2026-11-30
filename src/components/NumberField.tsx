/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useState } from 'react';

interface NumberFieldProps {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  id?: string;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  onValidationError?: (message: string | null) => void;
}

/**
 * Numeric input that keeps the typed text as a draft:
 * - valid in-range values are applied live (preview updates while typing)
 * - an empty / out-of-range draft is NOT forced to a number while typing
 * - on blur the draft is clamped to [min, max] (or reverted if empty)
 * - Escape reverts, Enter confirms
 */
export const NumberField: React.FC<NumberFieldProps> = ({
  value,
  onCommit,
  min,
  max,
  step = 1,
  id,
  ariaLabel,
  className = '',
  disabled,
  onValidationError,
}) => {
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);
  const hintId = useId();

  // Keep the field in sync with external changes (undo, presets, slider...) when not editing.
  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const parsed = draft.trim() === '' ? NaN : Number(draft);
  const invalid = !Number.isFinite(parsed) || parsed < min || parsed > max;

  const settle = () => {
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      if (clamped !== value) onCommit(clamped);
      setDraft(String(clamped));
    } else {
      setDraft(String(value));
    }
    onValidationError?.(null);
  };

  return (
    <>
      <input
        id={id}
        aria-label={ariaLabel}
        aria-invalid={focused && invalid ? true : undefined}
        aria-describedby={hintId}
        title={`Vlerat e lejuara: ${min}–${max}`}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={disabled ? String(value) : draft}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const n = text.trim() === '' ? NaN : Number(text);
          if (Number.isFinite(n) && n >= min && n <= max) {
            onValidationError?.(null);
            onCommit(n);
          } else {
            onValidationError?.(`Vlera duhet të jetë ndërmjet ${min} dhe ${max}.`);
          }
        }}
        onBlur={() => {
          settle();
          setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            settle();
          } else if (e.key === 'Escape') {
            setDraft(String(value));
          }
        }}
        className={`${className} ${focused && invalid ? 'border-red-500! focus:border-red-500!' : ''}`}
      />
      <span id={hintId} className="sr-only">
        {focused && invalid ? `Vlera duhet të jetë ndërmjet ${min} dhe ${max}.` : `Ndërmjet ${min} dhe ${max}.`}
      </span>
    </>
  );
};

