import { useId } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import type { AuditEvent } from './adminApi';
import { actionLabel, auditSummary, targetLabel } from './auditLabels';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';


export function AuditTime({ value }: { value: string }) {
    return <time dateTime={value}>{formatDateTimeVi(value)}</time>;
}

export function auditTarget(event: AuditEvent) {
    const label = targetLabel(event.targetType);
    return event.targetId ? `${label} · ${event.targetId}` : label;
}

export function AuditAction({ code }: { code: string }) {
    return <span className={styles.auditAction}>{actionLabel(code)}</span>;
}

function AuditOutcome({ event }: { event: AuditEvent }) {
    const labels: Record<string, string> = {
        SUCCESS: 'Thành công', FAILED: 'Thất bại', REJECTED: 'Bị từ chối', CANCELLED: 'Đã hủy',
    };
    const outcome: string = event.outcome;
    const tone = outcome === 'FAILED' || outcome === 'REJECTED' ? 'danger' : outcome === 'CANCELLED' ? 'neutral' : outcome === 'SUCCESS' ? undefined : 'warning';
    return <span className={styles.statusBadge} data-tone={tone}>{labels[event.outcome] ?? 'Không xác định'}</span>;
}

export { AuditOutcome };

export function AuditFeed({ events }: { events: AuditEvent[] }) {
    return <ul className={styles.auditFeed}>
        {events.map(event => <li key={event.id}>
            <AuditAction code={event.actionCode} />
            <span>{auditTarget(event)}</span>
            <div className={styles.auditFeedMeta}>
                <span>Thực hiện bởi {event.actorLabel}</span>
                <AuditTime value={event.occurredAt} />
            </div>
        </li>)}
    </ul>;
}

export function AuditDetails({ event, onClose }: { event: AuditEvent; onClose: () => void }) {
    const title = useId();
    const dialog = useModalDialog();
    return <dialog ref={dialog} className={styles.dialog} aria-labelledby={title} onCancel={e => {
        e.preventDefault();
        onClose();
    }}>
        <h2 id={title}>Chi tiết sự kiện #{event.id}</h2>
        <dl className={styles.auditDetails}>
            <dt>Hành động</dt><dd><AuditAction code={event.actionCode} /></dd>
            <dt>Thời gian</dt><dd><AuditTime value={event.occurredAt} /></dd>
            <dt>Người thực hiện</dt><dd>{event.actorLabel} (ID {event.actorId})</dd>
            <dt>Đối tượng</dt><dd>{auditTarget(event)}</dd>
            <dt>Kết quả</dt><dd><AuditOutcome event={event} /></dd>
            <dt>Nội dung</dt><dd>{auditSummary(event.actionCode, event.summary) || 'Không có nội dung bổ sung.'}</dd>
        </dl>
        <div className={styles.actions}><button type="button" className={styles.secondary} onClick={onClose}>Đóng</button></div>
    </dialog>;
}
