'use client';

import { useRef } from 'react';

/**
 * 6-digit OTP input (spec §6.2): six boxes, numeric, paste of a full code
 * supported, autofill-friendly (`autocomplete="one-time-code"` on the first
 * box). Value is exposed as a single string so parents can enable Verify at
 * length 6. Screen-reader friendly: the group is one labelled fieldset.
 */
export default function OtpInput({
  value,
  onChange,
  disabled = false,
  invalid = false,
  autoComplete = 'one-time-code',
  label = 'Verification code',
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoComplete?: string;
  label?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const digits = (v: string) => v.replace(/\D/g, '');

  function setDigit(index: number, raw: string) {
    const d = digits(raw);
    const chars = value.padEnd(6, ' ').split('');
    if (!d) {
      chars[index] = ' ';
      onChange(chars.join('').trimEnd());
      return;
    }
    if (d.length > 1) {
      // paste (or SMS autofill) of the full code starting at this box
      const merged = (value.slice(0, index) + d).slice(0, 6);
      onChange(merged);
      refs.current[Math.min(merged.length, 5)]?.focus();
      return;
    }
    chars[index] = d;
    onChange(chars.join('').trimEnd());
    if (index < 5) refs.current[index + 1]?.focus();
  }

  function onKeyUp(index: number, key: string) {
    if (key === 'Backspace' && index > 0 && !value[index]) {
      refs.current[index - 1]?.focus();
    }
    if (key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (key === 'ArrowRight' && index < 5) refs.current[index + 1]?.focus();
  }

  return (
    <div role="group" aria-label={label}>
      <div className="otp-group">
        {Array.from({ length: 6 }).map((_, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="otp-box"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={i === 0 ? 6 : 1}
            aria-label={`${label} digit ${i + 1}`}
            aria-invalid={invalid ? 'true' : 'false'}
            disabled={disabled}
            autoComplete={i === 0 ? autoComplete : 'off'}
            value={value[i] ?? ''}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyUp={(e) => onKeyUp(i, e.key)}
            onFocus={(e) => e.currentTarget.select()}
          />
        ))}
      </div>
    </div>
  );
}
