import { useId } from 'react';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';
import { ActionButton, OperationNotice, type ActionTone } from './AdminActions';

interface Props {
    title: string;
    prompt: string;
    busy: boolean;
    error?: string;
    tone?: ActionTone;
    confirmLabel?: string;
    onCancel: () => void;
    onConfirm: () => void;
}

export function ConfirmDialog({ title, prompt, busy, error, tone = 'warning', confirmLabel = 'Xác nhận', onCancel, onConfirm }: Props) {
    const headingId = useId();
    const descriptionId = useId();
    const dialog = useModalDialog();

    return (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby={headingId}
            aria-describedby={descriptionId} onCancel={event => {
                event.preventDefault();
                event.stopPropagation();
                if (!busy) onCancel();
            }}>
            <h2 id={headingId}>{title}</h2>
            <p id={descriptionId}>{prompt}</p>
            <OperationNotice tone="error">{error}</OperationNotice>
            <div className={styles.actions}>
                <ActionButton tone="neutral" autoFocus disabled={busy} onClick={onCancel}>Hủy</ActionButton>
                <ActionButton tone={tone} disabled={busy} onClick={onConfirm}>
                    {busy ? 'Đang xử lý…' : confirmLabel}
                </ActionButton>
            </div>
        </dialog>
    );
}
