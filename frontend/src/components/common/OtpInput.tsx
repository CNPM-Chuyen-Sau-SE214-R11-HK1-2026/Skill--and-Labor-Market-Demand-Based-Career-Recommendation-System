import { useId, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import styles from './OtpInput.module.css';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** One box per digit; supports typing, backspace, arrow keys and pasting the whole code. */
export function OtpInput({
  value,
  onChange,
  length = 8,
  label = 'Mã xác nhận',
  helperText,
  disabled = false,
  autoFocus = false,
}: OtpInputProps) {
  const id = useId();
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');

  const focus = (index: number) => boxes.current[Math.max(0, Math.min(length - 1, index))]?.focus();
  const write = (index: number, text: string) => {
    const clean = text.replace(/\D/g, '');
    if (!clean) return;
    const next = [...digits];
    clean.split('').slice(0, length - index).forEach((digit, offset) => { next[index + offset] = digit; });
    onChange(next.join('').slice(0, length));
    focus(index + clean.length);
  };
  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = [...digits];
      if (next[index]) { next[index] = ''; } else if (index > 0) { next[index - 1] = ''; focus(index - 1); }
      onChange(next.join(''));
    } else if (event.key === 'ArrowLeft') { event.preventDefault(); focus(index - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); focus(index + 1); }
  };
  const onPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    write(index, event.clipboardData.getData('text'));
  };

  return (
    <fieldset className={styles.root} disabled={disabled}>
      <legend className={styles.label} id={`${id}-label`}>{label}</legend>
      <div className={styles.boxes}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={element => { boxes.current[index] = element; }}
            className={styles.box}
            value={digit}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            autoFocus={autoFocus && index === 0}
            aria-label={`Chữ số ${index + 1} trên ${length}`}
            onChange={event => write(index, event.target.value.slice(-1))}
            onKeyDown={event => onKeyDown(index, event)}
            onPaste={event => onPaste(index, event)}
            onFocus={event => event.target.select()}
          />
        ))}
      </div>
      {helperText && <p className={styles.helper}>{helperText}</p>}
    </fieldset>
  );
}
