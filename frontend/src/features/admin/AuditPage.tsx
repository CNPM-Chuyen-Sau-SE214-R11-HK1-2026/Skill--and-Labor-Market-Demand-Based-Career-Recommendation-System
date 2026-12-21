import { useEffect, useState } from 'react';
import { Select } from '../../components/common/Select';
import { DateInput } from '../../components/common/DateInput';
import { adminApi, adminError } from './adminApi';
import type { AuditEvent } from './adminApi';
import { actionLabel, auditActions, auditDateBounds, auditTargets, targetLabel } from './auditLabels';
import { AuditAction, AuditDetails, AuditOutcome, AuditTime, auditTarget } from './AuditPresentation';
import styles from './Admin.module.css';

export function AuditLog({ fixedAction }: { fixedAction?: string }) {
    const [page, setPage] = useState(0); const [actor, setActor] = useState(''); const [action, setAction] = useState('');
    const [result, setResult] = useState<{ scope: string; events: AuditEvent[]; total: number }>();
    const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [outcome, setOutcome] = useState('');
    const [targetType, setTargetType] = useState(''); const [targetId, setTargetId] = useState('');
    const [request, setRequest] = useState<{ key: string; error?: string }>();
    const [attempt, setAttempt] = useState(0);
    const [selected, setSelected] = useState<AuditEvent>();
    const selectedAction = fixedAction ?? action;
    const scope = JSON.stringify([page, actor.trim(), selectedAction, targetType, targetId.trim(), from, to, outcome]);
    const key = JSON.stringify([scope, attempt]);
    const current = result?.scope === scope ? result : undefined;
    const { events, total } = current ?? { events: [], total: 0 };
    const bounds = auditDateBounds(from, to);
    const error = request?.key === key ? request.error : undefined;
    const loading = !bounds.error && request?.key !== key;
    useEffect(() => {
        const range = auditDateBounds(from, to);
        if (range.error) return;
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            adminApi.auditEvents({
                page, size: 20, actor: actor.trim() || undefined, action: selectedAction || undefined,
                targetType: targetType || undefined, targetId: targetId.trim() || undefined,
                from: range.from, to: range.to, outcome: outcome || undefined,
            }, controller.signal).then(data => {
                if (controller.signal.aborted) return;
                setResult({ scope, events: data.content, total: data.totalElements });
                setRequest({ key });
            }).catch(err => {
                if (!controller.signal.aborted) setRequest({ key, error: adminError(err) });
            });
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [page, actor, selectedAction, targetType, targetId, from, to, outcome, scope, key]);
    return <>
        <section className={styles.panel} aria-label="Bộ lọc nhật ký">
            <div className={`${styles.toolbar} ${styles.auditFilters}`}>
                <label className={styles.field}>Người thực hiện<input value={actor} onChange={e => { setActor(e.target.value); setPage(0); }} placeholder="VD: admin@gmail.com hoặc admin#1" /></label>
                {!fixedAction && <Select className={styles.field} label="Hành động" value={action} onChange={value => { setAction(value); setPage(0); }} options={[{ value: '', label: 'Tất cả hành động' }, ...auditActions.map(x => ({ value: x, label: actionLabel(x) }))]} />}
                {!fixedAction && <Select className={styles.field} label="Loại đối tượng" value={targetType} onChange={value => { setTargetType(value); setPage(0); }} options={[{ value: '', label: 'Tất cả đối tượng' }, ...auditTargets.map(type => ({ value: type, label: targetLabel(type) }))]} />}
                {!fixedAction && <label className={styles.field}>Mã đối tượng<input placeholder="VD: 12" value={targetId} maxLength={80} onChange={e => { setTargetId(e.target.value); setPage(0); }} /></label>}
                <DateInput label="Từ ngày" value={from} max={to || undefined} onChange={value => { setFrom(value); setPage(0); }} />
                <DateInput label="Đến ngày" value={to} min={from || undefined} onChange={value => { setTo(value); setPage(0); }} />
                {!fixedAction && <Select className={styles.field} label="Kết quả" value={outcome} onChange={value => { setOutcome(value); setPage(0); }} options={[{ value: '', label: 'Tất cả kết quả' }, { value: 'SUCCESS', label: 'Thành công' }, { value: 'FAILED', label: 'Thất bại' }, { value: 'REJECTED', label: 'Bị từ chối' }, { value: 'CANCELLED', label: 'Đã hủy' }]} />}
                <button className={styles.secondary} type="button" disabled={loading || Boolean(bounds.error)} onClick={() => setAttempt(x => x + 1)}>Làm mới</button>
            </div>
            {bounds.error && <p className={styles.error} role="alert">{bounds.error}</p>}
            {error && <div className={styles.error} role="alert">{current && events.length > 0 ? 'Đang hiển thị dữ liệu từ lần tải trước. ' : ''}{error} <button className={styles.secondary} onClick={() => setAttempt(x => x + 1)}>Thử lại</button></div>}
            {loading && <p role="status" className={styles.loadingState}>{events.length ? 'Đang làm mới nhật ký…' : 'Đang tải nhật ký…'}</p>}
            {!bounds.error && !events.length && !loading && !error && current && <div className={styles.emptyState}><strong>Không có sự kiện phù hợp</strong><p>{fixedAction ? 'Các lô đã nhập thành công sẽ xuất hiện tại đây.' : 'Các thao tác quản trị thành công sẽ xuất hiện tại đây.'}</p></div>}
            {!bounds.error && events.length > 0 && <>
                <p className={styles.muted}>{total.toLocaleString('vi-VN')} sự kiện</p>
                <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng nhật ký hệ thống">
                    <table className={`${styles.table} ${styles.auditTable}`}>
                        <thead><tr><th scope="col">Thời gian</th><th scope="col">Người thực hiện</th><th scope="col">Hành động</th><th scope="col">Đối tượng</th><th scope="col" className={styles.center}>Kết quả</th><th scope="col" className={styles.actionsCell}>Chi tiết</th></tr></thead>
                        <tbody>{events.map(event => <tr key={event.id}>
                            <td className={styles.nowrap}><AuditTime value={event.occurredAt} /></td>
                            <td>{event.actorLabel}</td>
                            <td><AuditAction code={event.actionCode} /></td>
                            <td>{auditTarget(event)}</td>
                            <td className={styles.center}><AuditOutcome event={event} /></td>
                            <td className={styles.actionsCell}><button type="button" aria-label={`Xem chi tiết sự kiện #${event.id}`}
                                onClick={() => setSelected(event)}>Xem</button></td>
                        </tr>)}</tbody>
                    </table>
                </div>
                <div className={styles.pager}><span>Trang {page + 1}</span><div className={styles.actions}><button className={styles.secondary} disabled={loading || Boolean(error) || page === 0} onClick={() => setPage(p => p - 1)}>Trước</button><button className={styles.secondary} disabled={loading || Boolean(error) || (page + 1) * 20 >= total} onClick={() => setPage(p => p + 1)}>Tiếp</button></div></div>
            </>}
        </section>
        {selected && <AuditDetails event={selected} onClose={() => setSelected(undefined)} />}
    </>;
}

export default function AuditPage() {
    return <div className={styles.page}>
        <header className={styles.heading}><h1>Nhật ký hệ thống</h1><p>Tra cứu thao tác quản trị theo người thực hiện, hành động, đối tượng và thời gian.</p></header>
        <AuditLog />
    </div>;
}
