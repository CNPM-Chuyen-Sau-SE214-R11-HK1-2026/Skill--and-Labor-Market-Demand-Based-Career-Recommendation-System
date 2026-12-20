import { useEffect, useState } from 'react';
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
                <label className={styles.field}>Người thực hiện<input value={actor} onChange={e => { setActor(e.target.value); setPage(0); }} placeholder="Email hoặc admin#ID trong nhật ký" /></label>
                {!fixedAction && <label className={styles.field}>Hành động<select value={action} onChange={e => { setAction(e.target.value); setPage(0); }}><option value="">Tất cả hành động</option>{auditActions.map(x => <option key={x} value={x}>{actionLabel(x)}</option>)}</select></label>}
                {!fixedAction && <label className={styles.field}>Loại đối tượng<select value={targetType} onChange={e => { setTargetType(e.target.value); setPage(0); }}><option value="">Tất cả đối tượng</option>{auditTargets.map(type => <option key={type} value={type}>{targetLabel(type)}</option>)}</select></label>}
                {!fixedAction && <label className={styles.field}>Mã đối tượng<input value={targetId} maxLength={80} onChange={e => { setTargetId(e.target.value); setPage(0); }} /></label>}
                <label className={styles.field}>Từ ngày<input type="date" aria-invalid={Boolean(bounds.error)} value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}} /></label>
                <label className={styles.field}>Đến ngày<input type="date" aria-invalid={Boolean(bounds.error)} value={to} onChange={e=>{setTo(e.target.value);setPage(0);}} /></label>
                {!fixedAction && <label className={styles.field}>Kết quả<select value={outcome} onChange={e=>{setOutcome(e.target.value);setPage(0);}}><option value="">Tất cả kết quả</option><option value="SUCCESS">Thành công</option><option value="FAILED">Thất bại</option><option value="REJECTED">Bị từ chối</option><option value="CANCELLED">Đã hủy</option></select></label>}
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
                        <thead><tr><th scope="col">Thời gian</th><th scope="col">Người thực hiện</th><th scope="col">Hành động</th><th scope="col">Đối tượng</th><th scope="col">Kết quả</th><th scope="col">Chi tiết</th></tr></thead>
                        <tbody>{events.map(event => <tr key={event.id}>
                            <td><AuditTime value={event.occurredAt} /></td>
                            <td>{event.actorLabel}</td>
                            <td><AuditAction code={event.actionCode} /></td>
                            <td>{auditTarget(event)}</td>
                            <td><AuditOutcome event={event} /></td>
                            <td><button type="button" className={styles.secondary} aria-label={`Xem chi tiết sự kiện #${event.id}`}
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
        <header className={styles.heading}><h1>Nhật ký hệ thống</h1></header>
        <AuditLog />
    </div>;
}
