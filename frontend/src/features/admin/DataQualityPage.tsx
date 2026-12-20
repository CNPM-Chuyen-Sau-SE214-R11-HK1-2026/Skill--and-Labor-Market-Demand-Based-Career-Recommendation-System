import { useCallback, useState } from 'react';
import { formatDateTimeVi } from '../../utils/formatters';
import { Link } from 'react-router-dom';
import { adminApi, type AdminDataQuality, type AggregateCount, type QualityIssue } from './adminApi';
import { ActionButton, OperationNotice } from './AdminActions';
import { marketNumber, snapshotLabel } from './marketLabels';
import { useAdminResource } from './useAdminResource';
import styles from './Admin.module.css';

const issues = [
    { code: 'OCCUPATION_WITHOUT_SKILLS', field: 'occupationsWithoutSkills', label: 'Nghề chưa có ánh xạ kỹ năng' },
    { code: 'OCCUPATION_WITHOUT_LMI', field: 'occupationsWithoutLmi', label: 'Nghề chưa có bản ghi LMI' },
    { code: 'SKILL_WITHOUT_OCCUPATIONS', field: 'unusedSkills', label: 'Kỹ năng chưa gán vào nghề' },
] as const;
const skillTypes: Record<string, string> = { TECHNICAL: 'Kỹ thuật', SOFT: 'Kỹ năng mềm', DOMAIN: 'Chuyên ngành' };

function Distribution({ title, rows, skills = false }: { title: string; rows: AggregateCount[]; skills?: boolean }) {
    return <section className={styles.qualityCard}>
        <h3>{title}</h3>
        {rows.length ? <dl className={styles.auditDetails}>{rows.map(row => <div key={row.code ?? 'ungrouped'} className={styles.distributionRow}>
            <dt>{(skills && row.code ? skillTypes[row.code] ?? row.label : row.label) ?? 'Chưa phân nhóm'}</dt>
            <dd>{marketNumber(row.count)}</dd>
        </div>)}</dl> : <p>Chưa có dữ liệu.</p>}
    </section>;
}

export default function DataQualityPage() {
    const [issue, setIssue] = useState<QualityIssue>(issues[0].code);
    const [draft, setDraft] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const summary = useAdminResource(adminApi.dataQuality);
    const load = useCallback((signal: AbortSignal) => adminApi.qualityIssues({ issue, query, page }, signal), [issue, query, page]);
    const detail = useAdminResource(load);
    const choose = (value: QualityIssue) => { setIssue(value); setPage(0); };
    const count = (field: keyof Pick<AdminDataQuality, 'occupationsWithoutSkills' | 'occupationsWithoutLmi' | 'unusedSkills'>) =>
        summary.data ? marketNumber(summary.data[field]) : '—';
    return <div className={styles.page}>
        <header className={styles.heading}><h1>Chất lượng dữ liệu</h1>
            <p>Kiểm tra độ phủ kỹ năng và dữ liệu thị trường trên toàn bộ danh mục.</p>
        </header>
        <section className={styles.panel} aria-label="Tổng hợp chất lượng">
            <div className={styles.sectionHeading}>
                <h2 className={styles.sectionTitle}>Chỉ số toàn hệ thống</h2>
                <ActionButton tone="neutral" disabled={summary.loading || detail.loading} onClick={() => { summary.retry(); detail.retry(); }}>Làm mới</ActionButton>
            </div>
            {summary.loading && <p role="status">Đang tính chỉ số…</p>}
            {summary.error && <OperationNotice tone="error">{summary.error}</OperationNotice>}
            <div className={styles.segmented} role="group" aria-label="Loại vấn đề">{issues.map(item => <button type="button" key={item.code}
                aria-pressed={issue === item.code} onClick={() => choose(item.code)}>
                {item.label} <span className={styles.segmentCount}>{count(item.field)}</span>
            </button>)}</div>
            {summary.data && <>
                <div className={styles.qualityGrid}>
                    <Distribution title="Nghề theo nhóm" rows={summary.data.occupationGroups} />
                    <Distribution title="Kỹ năng theo loại" rows={summary.data.skillTypes} skills />
                    <section className={styles.qualityCard}>
                        <h3>Độ phủ thời gian LMI</h3>
                        {summary.data.oldestSnapshot && summary.data.newestSnapshot ? <>
                            <p className={styles.qualityFigure}>{marketNumber(summary.data.lmiRecords)} <small>bản ghi</small></p>
                            <p className={styles.muted}>Từ {snapshotLabel(summary.data.oldestSnapshot)} đến {snapshotLabel(summary.data.newestSnapshot)}</p>
                        </> : <p>Chưa có bản ghi LMI.</p>}
                    </section>
                </div>
                <p className={`${styles.muted} ${styles.qualityStamp}`}>Tính lúc {formatDateTimeVi(summary.data.generatedAt)}.</p>
            </>}
        </section>
        <section className={styles.panel} aria-labelledby="quality-issue-heading">
            <h2 id="quality-issue-heading" className={styles.sectionTitle}>{issues.find(item => item.code === issue)?.label}</h2>
            <form className={`${styles.toolbar} ${styles.searchBar}`} onSubmit={e => { e.preventDefault(); setQuery(draft.trim()); setPage(0); }}>
                <label className={styles.field}>Tên hoặc mã
                    <input type="search" maxLength={200} placeholder="VD: Backend Engineer hoặc SOC-15-1254" value={draft} onChange={e => setDraft(e.target.value)} />
                </label>
                <ActionButton type="submit">Tìm</ActionButton>
            </form>
            {detail.loading && <p role="status">Đang tải mục cần bổ sung…</p>}
            {detail.error && <OperationNotice tone="error">{detail.error} <ActionButton tone="neutral" onClick={detail.retry}>Thử lại</ActionButton></OperationNotice>}
            {detail.data && <>
                {detail.data.content.length === 0 ? <p role="status">Không có mục phù hợp.</p> : <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Bảng mục cần bổ sung">
                    <table className={styles.table}><thead><tr><th scope="col">Mã</th><th scope="col">Tên</th><th scope="col" className={styles.actionsCell}>Thao tác</th></tr></thead>
                        <tbody>{detail.data.content.map(item => {
                            const params = new URLSearchParams({ q: item.code });
                            if (issue === 'SKILL_WITHOUT_OCCUPATIONS') params.set('tab', 'skills');
                            return <tr key={item.id}><td className={styles.code}>{item.code}</td><td><strong>{item.label}</strong></td><td className={styles.actionsCell}>
                                {issue === 'OCCUPATION_WITHOUT_LMI'
                                    ? <Link className={styles.textButton} to="/admin/lmi?tab=import">Nhập LMI</Link>
                                    : issue === 'SKILL_WITHOUT_OCCUPATIONS'
                                        ? <><Link className={styles.textButton} to={`/admin/taxonomy?${params}`}>Xem kỹ năng</Link>{' · '}
                                            <Link className={styles.textButton} to="/admin/taxonomy">Chọn nghề để gán</Link></>
                                        : <Link className={styles.textButton} to={`/admin/taxonomy?${params}`}>Mở danh mục nghề</Link>}
                            </td></tr>;
                        })}</tbody>
                    </table>
                </div>}
                <div className={styles.pager}>
                    <span>{marketNumber(detail.data.totalElements)} mục</span>
                    <div className={styles.actions}>
                        <ActionButton tone="neutral" disabled={page === 0} onClick={() => setPage(n => n - 1)}>Trước</ActionButton>
                        <ActionButton tone="neutral" disabled={detail.data.last} onClick={() => setPage(n => n + 1)}>Tiếp</ActionButton>
                    </div>
                </div>
            </>}
        </section>
    </div>;
}
