import React, { useId, useState } from 'react';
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
  const generatedId = useId();
  const inputId = id || (label || type === 'password' ? generatedId : undefined);
  const password = type === 'password';
  const toggleLabel = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';

  return (
    <div className={styles.wrapper}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}
      <div className={password ? styles.passwordField : styles.fieldRow}><input
        id={inputId}
        type={password && visible ? 'text' : type}
        aria-invalid={error ? true : undefined}
        aria-describedby={inputId && (error || helperText) ? inputId + '-hint' : undefined}
        className={`${styles.input} ${error ? styles.inputError : ''} ${className}`}
        {...rest}
      />
        {password && <button type="button" className={styles.passwordToggle} aria-controls={inputId}
          aria-label={toggleLabel} title={toggleLabel} disabled={rest.disabled}
          onClick={() => setVisible(value => !value)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            {visible ? <>
              <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M6.1 6.1C3.5 8 2 12 2 12s3.6 6 10 6c1.5 0 2.8-.3 4-.8M10.5 6.1 12 6c6.4 0 10 6 10 6s-.8 1.3-2.2 2.7" />
            </> : <>
              <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
              <circle cx="12" cy="12" r="2.5" />
            </>}
          </svg>
        </button>}
      </div>
      {error && <span id={inputId && inputId + '-hint'} className={styles.errorMessage}>{error}</span>}
      {!error && helperText && <span id={inputId && inputId + '-hint'} className={styles.helperMessage}>{helperText}</span>}
    </div>
  );
};
