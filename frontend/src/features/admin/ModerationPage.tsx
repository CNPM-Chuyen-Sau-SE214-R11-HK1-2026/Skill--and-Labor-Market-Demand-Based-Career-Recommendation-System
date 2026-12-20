import { useCallback, useEffect, useState } from 'react';
import { adminApi, adminError } from './adminApi';
import type {
    CompanyModerationItem,
    JobModerationItem,
    ModerationAction,
    ModerationStatus,
    ModerationSummary,
} from './adminApi';
import styles from './Admin.module.css';

const STATUS_OPTIONS: { value: ModerationStatus | 'ALL'; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    { value: 'PENDING', label: 'Chờ duyệt' },
    { value: 'NEEDS_CHANGES', label: 'Cần bổ sung' },
    { value: 'APPROVED', label: 'Đã duyệt' },
    { value: 'REJECTED', label: 'Từ chối' },
    { value: 'HIDDEN', label: 'Tạm ẩn' },
];

const STATUS_LABEL: Record<ModerationStatus, string> = {
    PENDING: 'Chờ duyệt',
    APPROVED: 'Đã duyệt',
    NEEDS_CHANGES: 'Cần bổ sung',
    REJECTED: 'Từ chối',
    HIDDEN: 'Tạm ẩn',
};

export default function ModerationPage() {
    const [tab, setTab] = useState<'companies' | 'jobs'>('companies');
    const [statusFilter, setStatusFilter] = useState<ModerationStatus | 'ALL'>('ALL');
    const [summary, setSummary] = useState<ModerationSummary | null>(null);
    const [companies, setCompanies] = useState<CompanyModerationItem[]>([]);
    const [jobs, setJobs] = useState<JobModerationItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [reasonByKey, setReasonByKey] = useState<Record<string, string>>({});

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const status = statusFilter === 'ALL' ? undefined : statusFilter;
            const [sum, comp, jobList] = await Promise.all([
                adminApi.moderationSummary(),
                adminApi.moderationCompanies(status),
                adminApi.moderationJobs(status),
            ]);
            setSummary(sum);
            setCompanies(comp);
            setJobs(jobList);
        } catch (err) {
            setMessage({ type: 'err', text: adminError(err) });
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const handleDecision = async (
        kind: 'companies' | 'jobs',
        id: number,
        action: ModerationAction
    ) => {
        const key = `${kind}-${id}`;
        const reason = (reasonByKey[key] ?? '').trim();
        if (action !== 'APPROVE' && !reason) {
            setMessage({
                type: 'err',
                text: 'Vui lòng nhập lý do trước khi yêu cầu chỉnh sửa, từ chối hoặc tạm ẩn.',
            });
            return;
        }
        setBusyId(id);
        setMessage(null);
        try {
            if (kind === 'companies') {
                await adminApi.moderateCompany(id, { action, reason: reason || undefined });
            } else {
                await adminApi.moderateJob(id, { action, reason: reason || undefined });
            }
            setReasonByKey((prev) => ({ ...prev, [key]: '' }));
            setMessage({ type: 'ok', text: `Đã cập nhật trạng thái kiểm duyệt (${action}).` });
            await loadData();
        } catch (err) {
            setMessage({ type: 'err', text: adminError(err) });
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className={styles.page}>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>Kiểm duyệt doanh nghiệp &amp; tin tuyển dụng</h1>
                    <p className={styles.pageSubtitle}>
                        Xem xét, chấp thuận, yêu cầu bổ sung, từ chối hoặc tạm ẩn hồ sơ doanh nghiệp và tin tuyển dụng trước khi công khai.
                    </p>
                </div>
            </div>

            {summary && (
                <div className={styles.metricsGrid} style={{ marginBottom: '1rem' }}>
                    <div className={styles.metricCard}>
                        <span className={styles.metricLabel}>Doanh nghiệp chờ duyệt</span>
                        <strong className={styles.metricValue}>{summary.companiesPending}</strong>
                    </div>
                    <div className={styles.metricCard}>
                        <span className={styles.metricLabel}>Doanh nghiệp đã duyệt</span>
                        <strong className={styles.metricValue}>{summary.companiesApproved}</strong>
                    </div>
                    <div className={styles.metricCard}>
                        <span className={styles.metricLabel}>Tin tuyển dụng chờ duyệt</span>
                        <strong className={styles.metricValue}>{summary.jobsPending}</strong>
                    </div>
                    <div className={styles.metricCard}>
                        <span className={styles.metricLabel}>Tin tuyển dụng đã duyệt</span>
                        <strong className={styles.metricValue}>{summary.jobsApproved}</strong>
                    </div>
                </div>
            )}

            {message && (
                <div
                    role="status"
                    style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        marginBottom: '1rem',
                        background: message.type === 'ok' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                        color: message.type === 'ok' ? '#047857' : '#b91c1c',
                    }}
                >
                    {message.text}
                </div>
            )}

            <div className={styles.toolbar} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <button
                    type="button"
                    className={tab === 'companies' ? styles.primaryButton : styles.secondaryButton}
                    onClick={() => setTab('companies')}
                >
                    Doanh nghiệp ({companies.length})
                </button>
                <button
                    type="button"
                    className={tab === 'jobs' ? styles.primaryButton : styles.secondaryButton}
                    onClick={() => setTab('jobs')}
                >
                    Tin tuyển dụng ({jobs.length})
                </button>
                <select
                    aria-label="Lọc theo trạng thái kiểm duyệt"
                    className={styles.input}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as ModerationStatus | 'ALL')}
                    style={{ marginLeft: 'auto', minWidth: '170px' }}
                >
                    {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            </div>

            {loading ? (
                <p>Đang tải hàng đợi kiểm duyệt...</p>
            ) : tab === 'companies' ? (
                <div style={{ display: 'grid', gap: '0.85rem' }}>
                    {companies.length === 0 ? (
                        <p>Không có hồ sơ doanh nghiệp nào trong bộ lọc này.</p>
                    ) : (
                        companies.map((c) => {
                            const key = `companies-${c.id}`;
                            return (
                                <article key={c.id} className={styles.panel} style={{ padding: '1rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                                {c.name}
                                                {c.demo && (
                                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'rgba(245,158,11,0.18)', color: '#b45309' }}>
                                                        DEMO
                                                    </span>
                                                )}
                                            </h2>
                                            <p style={{ margin: '0.25rem 0', opacity: 0.8, fontSize: '0.86rem' }}>
                                                MST: {c.taxCode || 'Thiếu'} · Ngành: {c.industry || 'Thiếu'} · Địa điểm: {c.location || '—'} · Email: {c.contactEmail || 'Thiếu'}
                                            </p>
                                            {c.website && (
                                                <a href={c.website} target="_blank" rel="noreferrer" style={{ fontSize: '0.84rem' }}>
                                                    {c.website} ↗
                                                </a>
                                            )}
                                            {c.description && <p style={{ margin: '0.4rem 0', fontSize: '0.88rem' }}>{c.description}</p>}
                                            {c.moderationReason && (
                                                <p style={{ margin: '0.35rem 0', fontSize: '0.84rem', color: '#b45309' }}>
                                                    Lý do gần nhất: {c.moderationReason}
                                                    {c.moderatedByLabel ? ` (bởi ${c.moderatedByLabel})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                                            {STATUS_LABEL[c.moderationStatus]}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem', alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            className={styles.input}
                                            style={{ flex: '1 1 240px' }}
                                            placeholder="Nhập lý do (bắt buộc khi yêu cầu sửa, từ chối, tạm ẩn)"
                                            value={reasonByKey[key] ?? ''}
                                            onChange={(e) => setReasonByKey((p) => ({ ...p, [key]: e.target.value }))}
                                        />
                                        <button type="button" className={styles.primaryButton} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'APPROVE')}>
                                            Chấp thuận
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'REQUEST_CHANGES')}>
                                            Yêu cầu sửa
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'REJECT')}>
                                            Từ chối
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'HIDE')}>
                                            Tạm ẩn
                                        </button>
                                    </div>
                                </article>
                            );
                        })
                    )}
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '0.85rem' }}>
                    {jobs.length === 0 ? (
                        <p>Không có tin tuyển dụng nào trong bộ lọc này.</p>
                    ) : (
                        jobs.map((j) => {
                            const key = `jobs-${j.id}`;
                            return (
                                <article key={j.id} className={styles.panel} style={{ padding: '1rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                                {j.title}
                                                {j.demo && (
                                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'rgba(245,158,11,0.18)', color: '#b45309' }}>
                                                        DEMO
                                                    </span>
                                                )}
                                            </h2>
                                            <p style={{ margin: '0.25rem 0', opacity: 0.8, fontSize: '0.86rem' }}>
                                                Doanh nghiệp: <strong>{j.companyName}</strong> ({STATUS_LABEL[j.companyStatus]}) · {j.location || '—'} · {j.workMode}
                                                {j.jobStatus ? ` · ${j.jobStatus === 'OPEN' ? 'Đang mở' : 'Đã đóng'}` : ''}
                                            </p>
                                            <p style={{ margin: '0.2rem 0', fontSize: '0.84rem', opacity: 0.85 }}>
                                                Nghề liên kết: <strong>{j.occupationTitle || 'Chưa gắn nghề'}</strong>
                                                {` · Cấp bậc: ${j.experienceLevel || 'Chưa cập nhật'}`}
                                                {` · Hạn nộp: ${j.applicationDeadline || 'Tuyển thường trực'}`}
                                            </p>
                                            {(j.salaryMin !== null || j.salaryMax !== null) && (
                                                <p style={{ margin: '0.2rem 0', fontSize: '0.84rem' }}>
                                                    Mức lương: {j.salaryMin?.toLocaleString('vi-VN') ?? '?'} – {j.salaryMax?.toLocaleString('vi-VN') ?? '?'} VNĐ
                                                </p>
                                            )}
                                            {j.description && <p style={{ margin: '0.4rem 0', fontSize: '0.88rem' }}>{j.description}</p>}
                                            {j.requirements && <p style={{ margin: '0.25rem 0', fontSize: '0.86rem' }}><strong>Yêu cầu:</strong> {j.requirements}</p>}
                                            {j.benefits && <p style={{ margin: '0.25rem 0', fontSize: '0.86rem' }}><strong>Quyền lợi:</strong> {j.benefits}</p>}
                                            {j.skills && j.skills.length > 0 && (
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', margin: '0.35rem 0' }}>
                                                    {j.skills.map((skill) => (
                                                        <span
                                                            key={skill.skillId}
                                                            style={{
                                                                fontSize: '0.76rem',
                                                                padding: '0.12rem 0.5rem',
                                                                borderRadius: '999px',
                                                                background: skill.required ? 'rgba(7,95,203,0.12)' : 'rgba(100,116,139,0.14)',
                                                                color: skill.required ? '#075fcb' : 'inherit',
                                                            }}
                                                        >
                                                            {skill.name}{skill.required ? ' (Bắt buộc)' : ' (Tùy chọn)'}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                            {j.moderationReason && (
                                                <p style={{ margin: '0.35rem 0', fontSize: '0.84rem', color: '#b45309' }}>
                                                    Lý do gần nhất: {j.moderationReason}
                                                    {j.moderatedByLabel ? ` (bởi ${j.moderatedByLabel})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                                            {STATUS_LABEL[j.moderationStatus]}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem', alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            className={styles.input}
                                            style={{ flex: '1 1 240px' }}
                                            placeholder="Nhập lý do (bắt buộc khi yêu cầu sửa, từ chối, tạm ẩn)"
                                            value={reasonByKey[key] ?? ''}
                                            onChange={(e) => setReasonByKey((p) => ({ ...p, [key]: e.target.value }))}
                                        />
                                        <button type="button" className={styles.primaryButton} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'APPROVE')}>
                                            Chấp thuận
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'REQUEST_CHANGES')}>
                                            Yêu cầu sửa
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'REJECT')}>
                                            Từ chối
                                        </button>
                                        <button type="button" className={styles.secondaryButton} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'HIDE')}>
                                            Tạm ẩn
                                        </button>
                                    </div>
                                </article>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}
