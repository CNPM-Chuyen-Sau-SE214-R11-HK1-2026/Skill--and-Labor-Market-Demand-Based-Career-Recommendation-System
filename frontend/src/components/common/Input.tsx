import React, { useState } from 'react';
import styles from './Input.module.css';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  id,
  className = '',
  type,
  ...rest
}) => {
  const [visible, setVisible] = useState(false);
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={styles.wrapper}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}
      <div className={styles.fieldRow} data-password={type === 'password' || undefined}>
        <input
          id={inputId}
          type={type === 'password' && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={inputId && (error || helperText) ? inputId + '-hint' : undefined}
          className={`${styles.input} ${error ? styles.inputError : ''} ${className}`}
          {...rest}
        />
        {type === 'password' && (
          <button type="button" className={styles.toggle} aria-controls={inputId} aria-pressed={visible}
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            disabled={rest.disabled} onClick={() => setVisible(value => !value)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="M4 4l16 16" />}
            </svg>
          </button>
        )}
      </div>
      {error && <span id={inputId && inputId + '-hint'} className={styles.errorMessage}>{error}</span>}
      {!error && helperText && <span id={inputId && inputId + '-hint'} className={styles.helperMessage}>{helperText}</span>}
    </div>
  );
};
