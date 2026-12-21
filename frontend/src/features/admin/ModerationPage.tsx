import { useCallback, useEffect, useState } from 'react';
import { Select } from '../../components/common/Select';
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
    const [reasonErrorKey, setReasonErrorKey] = useState<string | null>(null);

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
            setReasonErrorKey(key);
            document.getElementById(`reason-${key}`)?.focus();
            return;
        }
        setReasonErrorKey(null);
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
            <header className={styles.heading}>
                <div>
                    <h1>Kiểm duyệt doanh nghiệp &amp; tin tuyển dụng</h1>
                    <p>
                        Xem xét, chấp thuận, yêu cầu bổ sung, từ chối hoặc tạm ẩn hồ sơ doanh nghiệp và tin tuyển dụng trước khi công khai.
                    </p>
                </div>
            </header>

            {summary && (
                <div className={`${styles.metricGrid} ${styles.moderationMetrics}`}>
                    <div className={styles.metric}>
                        <span className={styles.metricLabel}>Doanh nghiệp chờ duyệt</span>
                        <strong className={styles.metricNumber}>{summary.companiesPending}</strong>
                    </div>
                    <div className={styles.metric}>
                        <span className={styles.metricLabel}>Doanh nghiệp đã duyệt</span>
                        <strong className={styles.metricNumber}>{summary.companiesApproved}</strong>
                    </div>
                    <div className={styles.metric}>
                        <span className={styles.metricLabel}>Tin tuyển dụng chờ duyệt</span>
                        <strong className={styles.metricNumber}>{summary.jobsPending}</strong>
                    </div>
                    <div className={styles.metric}>
                        <span className={styles.metricLabel}>Tin tuyển dụng đã duyệt</span>
                        <strong className={styles.metricNumber}>{summary.jobsApproved}</strong>
                    </div>
                </div>
            )}

            {message && (
                <div role="status" className={`${styles.moderationMessage} ${message.type === 'ok' ? styles.success : styles.error}`}>
                    {message.text}
                </div>
            )}

            <div className={styles.moderationToolbar}>
                <div className={styles.segmented} role="group" aria-label="Loại hồ sơ">
                    <button type="button" aria-pressed={tab === 'companies'} onClick={() => setTab('companies')}>
                        Doanh nghiệp <span className={styles.segmentCount}>{companies.length}</span>
                    </button>
                    <button type="button" aria-pressed={tab === 'jobs'} onClick={() => setTab('jobs')}>
                        Tin tuyển dụng <span className={styles.segmentCount}>{jobs.length}</span>
                    </button>
                </div>
                <Select className={styles.moderationFilter} label="Trạng thái" value={statusFilter} onChange={value => setStatusFilter(value as ModerationStatus | 'ALL')} options={STATUS_OPTIONS.map(opt => ({ value: opt.value, label: opt.label }))} />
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
                                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'var(--color-warning-bg)', color: 'var(--color-warning-text)' }}>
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
                                                <p style={{ margin: '0.35rem 0', fontSize: '0.84rem', color: 'var(--color-warning-text)' }}>
                                                    Lý do gần nhất: {c.moderationReason}
                                                    {c.moderatedByLabel ? ` (bởi ${c.moderatedByLabel})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <span className={styles.moderationStatus} data-status={c.moderationStatus}>{STATUS_LABEL[c.moderationStatus]}</span>
                                    </div>
                                    <div className={styles.reasonRow}>
                                        <div className={styles.reasonField}>
                                            <input
                                                id={`reason-${key}`}
                                                type="text"
                                                aria-label="Lý do kiểm duyệt"
                                                aria-invalid={reasonErrorKey === key || undefined}
                                                aria-describedby={reasonErrorKey === key ? `reason-${key}-error` : undefined}
                                                placeholder="Nhập lý do (bắt buộc khi yêu cầu sửa, từ chối, tạm ẩn)"
                                                value={reasonByKey[key] ?? ''}
                                                onChange={(e) => {
                                                    setReasonByKey((p) => ({ ...p, [key]: e.target.value }));
                                                    if (reasonErrorKey === key) setReasonErrorKey(null);
                                                }}
                                            />
                                            {reasonErrorKey === key && <p id={`reason-${key}-error`} className={styles.fieldError} role="alert">
                                                Nhập lý do trước khi yêu cầu sửa, từ chối hoặc tạm ẩn.</p>}
                                        </div>
                                        <button type="button" className={styles.button} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'APPROVE')}>
                                            Chấp thuận
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'REQUEST_CHANGES')}>
                                            Yêu cầu sửa
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'REJECT')}>
                                            Từ chối
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === c.id} onClick={() => void handleDecision('companies', c.id, 'HIDE')}>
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
                                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'var(--color-warning-bg)', color: 'var(--color-warning-text)' }}>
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
                                                <p style={{ margin: '0.35rem 0', fontSize: '0.84rem', color: 'var(--color-warning-text)' }}>
                                                    Lý do gần nhất: {j.moderationReason}
                                                    {j.moderatedByLabel ? ` (bởi ${j.moderatedByLabel})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <span className={styles.moderationStatus} data-status={j.moderationStatus}>{STATUS_LABEL[j.moderationStatus]}</span>
                                    </div>
                                    <div className={styles.reasonRow}>
                                        <div className={styles.reasonField}>
                                            <input
                                                id={`reason-${key}`}
                                                type="text"
                                                aria-label="Lý do kiểm duyệt"
                                                aria-invalid={reasonErrorKey === key || undefined}
                                                aria-describedby={reasonErrorKey === key ? `reason-${key}-error` : undefined}
                                                placeholder="Nhập lý do (bắt buộc khi yêu cầu sửa, từ chối, tạm ẩn)"
                                                value={reasonByKey[key] ?? ''}
                                                onChange={(e) => {
                                                    setReasonByKey((p) => ({ ...p, [key]: e.target.value }));
                                                    if (reasonErrorKey === key) setReasonErrorKey(null);
                                                }}
                                            />
                                            {reasonErrorKey === key && <p id={`reason-${key}-error`} className={styles.fieldError} role="alert">
                                                Nhập lý do trước khi yêu cầu sửa, từ chối hoặc tạm ẩn.</p>}
                                        </div>
                                        <button type="button" className={styles.button} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'APPROVE')}>
                                            Chấp thuận
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'REQUEST_CHANGES')}>
                                            Yêu cầu sửa
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'REJECT')}>
                                            Từ chối
                                        </button>
                                        <button type="button" className={styles.secondary} disabled={busyId === j.id} onClick={() => void handleDecision('jobs', j.id, 'HIDE')}>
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
