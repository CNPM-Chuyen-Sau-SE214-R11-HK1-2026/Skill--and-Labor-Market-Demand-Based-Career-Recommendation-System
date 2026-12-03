import { useId } from 'react';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';

interface Props {
    title: string;
    prompt: string;
    busy: boolean;
    error?: string;
    onCancel: () => void;
    onConfirm: () => void;
}

export function ConfirmDialog({ title, prompt, busy, error, onCancel, onConfirm }: Props) {
    const headingId = useId();
    const descriptionId = useId();
    const dialog = useModalDialog();

    return (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby={headingId}
            aria-describedby={descriptionId} onCancel={event => {
                event.preventDefault();
                if (!busy) onCancel();
            }}>
            <h2 id={headingId}>{title}</h2>
            <p id={descriptionId}>{prompt}</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.actions}>
                <button type="button" className={styles.secondary} disabled={busy}
                    onClick={onCancel}>Hủy</button>
                <button type="button" className={styles.button} disabled={busy} onClick={onConfirm}>
                    {busy ? 'Đang xử lý…' : 'Xác nhận'}
                </button>
            </div>
        </dialog>
    );
}
