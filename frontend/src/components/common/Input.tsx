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
      <div className={styles.fieldRow}><input
        id={inputId}
        type={type === 'password' && visible ? 'text' : type}
        aria-invalid={error ? true : undefined}
        aria-describedby={inputId && (error || helperText) ? inputId + '-hint' : undefined}
        className={`${styles.input} ${error ? styles.inputError : ''} ${className}`}
        {...rest}
      />
        {type === 'password' && <button type="button" aria-controls={inputId} aria-pressed={visible}
          disabled={rest.disabled} onClick={() => setVisible(value => !value)}>{visible ? 'Ẩn' : 'Hiện'}</button>}
      </div>
      {error && <span id={inputId && inputId + '-hint'} className={styles.errorMessage}>{error}</span>}
      {!error && helperText && <span id={inputId && inputId + '-hint'} className={styles.helperMessage}>{helperText}</span>}
    </div>
  );
};
