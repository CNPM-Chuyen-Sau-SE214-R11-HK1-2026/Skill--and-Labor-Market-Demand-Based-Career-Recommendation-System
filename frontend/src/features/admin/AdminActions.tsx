import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Admin.module.css';

export type ActionTone = 'primary' | 'neutral' | 'edit' | 'positive' | 'warning' | 'destructive';

export function ActionButton({ tone = 'primary', className = '', type = 'button', ...props }:
    ButtonHTMLAttributes<HTMLButtonElement> & { tone?: ActionTone }) {
    return <button {...props} type={type} data-tone={tone}
        className={`${styles.actionButton} ${tone === 'primary' ? styles.button : styles.secondary} ${className}`} />;
}

export function OperationNotice({ tone, children }: { tone: 'success' | 'error'; children: ReactNode }) {
    if (!children) return null;
    return <div className={styles[tone]} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}
