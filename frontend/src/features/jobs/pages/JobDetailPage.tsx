import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { useSavedJobs } from '../context/SavedJobsContext';
import {
  extractJobErrorMessage,
  getJobDetail,
  isJobRequestAborted,
} from '../services/jobService';
import type { JobDetail } from '../types/job.types';
import {
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODE_LABELS,
  formatDeadline,
  formatJobSalary,
  toSafeHttpUrl,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

export default function JobDetailPage() {
  const { id } = useParams<'id'>();
  const parsed = id && /^\d+$/.test(id) ? Number(id) : NaN;
  const jobId = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;

  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const savedJobs = useSavedJobs();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';

  const [job, setJob] = useState<JobDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'notFound' | 'error'>(
    jobId ? 'loading' : 'notFound'
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!jobId) {
      setStatus('notFound');
      setJob(null);
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    void getJobDetail(jobId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setJob(res);
          setStatus('ok');
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isJobRequestAborted(cause)) return;
        const statusCode = (cause as { response?: { status?: number } } | null)?.response?.status;
        if (statusCode === 404 || statusCode === 400) {
          setStatus('notFound');
        } else {
          setError(extractJobErrorMessage(cause, 'Không thể tải thông tin tin tuyển dụng.'));
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [jobId, reloadKey]);

  const saved = job && isCandidate ? savedJobs.isSaved(job.id) : false;
  const busy = job ? savedJobs.pendingIds.has(job.id) : false;
  const safeWebsiteUrl = job ? toSafeHttpUrl(job.company.website) : null;
  const savedStateLoading = isCandidate && (savedJobs.isLoading || savedJobs.isRevalidating);
  const savedStateError = isCandidate && savedJobs.error !== null;
  const actionError =
    job && isCandidate && savedJobs.actionErrorJobId === job.id ? savedJobs.actionError : null;

  const handleToggle = () => {
    if (!job) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (!isCandidate || busy) return;
    if (savedStateError) {
      savedJobs.reload();
      return;
    }
    if (savedStateLoading) return;
    void savedJobs.toggle(job.id);
  };

  return (
    <div className={styles.page}>
      <Link to="/jobs" className={styles.backLink}>
        ← Quay lại danh sách việc làm
      </Link>

      {status === 'loading' ? (
        <section className={styles.stateCard} role="status" aria-busy="true">
          <p>Đang tải chi tiết việc làm…</p>
        </section>
      ) : status === 'notFound' ? (
        <section className={styles.stateCard}>
          <h1 className={styles.heroTitle}>Tin tuyển dụng không còn khả dụng</h1>
          <p className={styles.meta}>Tin tuyển dụng này không tồn tại, đã đóng, đã hết hạn hoặc đang tạm ẩn.</p>
          <Link to="/jobs" className={styles.primaryBtn}>
            Xem các tin đang mở
          </Link>
        </section>
      ) : status === 'error' || !job ? (
        <section className={styles.stateCard} role="alert">
          <h1 className={styles.heroTitle}>Không thể tải tin tuyển dụng</h1>
          <p className={styles.errorText}>{error}</p>
          <button type="button" className={styles.secondaryBtn} onClick={() => setReloadKey((k) => k + 1)}>
            Thử lại
          </button>
        </section>
      ) : (
        <>
          <header className={styles.hero}>
            <div>
              <div className={styles.badges}>
                <span className={styles.badge}>{WORK_MODE_LABELS[job.workMode]}</span>
                {job.experienceLevel && (
                  <span className={`${styles.badge} ${styles.badgeNeutral}`}>
                    {EXPERIENCE_LEVEL_LABELS[job.experienceLevel]}
                  </span>
                )}
                {job.demo && <span className={`${styles.badge} ${styles.badgeDemo}`}>DEMO</span>}
              </div>
              <h1 className={styles.heroTitle} style={{ marginTop: 8 }}>
                {job.title}
              </h1>
              <p className={styles.meta}>
                {job.company.name}
                {job.location ? ` · ${job.location}` : ''}
                {` · Hạn nộp: ${formatDeadline(job.applicationDeadline)}`}
              </p>
              <div className={styles.salary} style={{ marginTop: 8 }}>
                {formatJobSalary(job.salaryMin, job.salaryMax)}
              </div>
            </div>

            <div className={styles.heroActions}>
              {job.occupationId && (
                <Link to={`/occupations/${job.occupationId}`} className={styles.secondaryBtn}>
                  Xem nghề liên quan
                </Link>
              )}
              {(isCandidate || !isAuthenticated) && (
                <button
                  type="button"
                  className={saved || savedStateError ? styles.secondaryBtn : styles.primaryBtn}
                  disabled={busy || savedStateLoading}
                  onClick={handleToggle}
                >
                  {savedStateError
                    ? 'Tải lại trạng thái lưu'
                    : savedStateLoading
                      ? 'Đang kiểm tra...'
                      : saved
                        ? 'Đã lưu'
                        : 'Lưu việc làm'}
                </button>
              )}
            </div>
          </header>

          {isCandidate && savedJobs.error && (
            <div className={styles.noticeBanner} role="alert">
              <p className={styles.errorText}>
                Không thể xác định trạng thái việc làm đã lưu: {savedJobs.error}
              </p>
              <button type="button" className={styles.secondaryBtn} onClick={savedJobs.reload}>
                Tải lại trạng thái lưu
              </button>
            </div>
          )}

          {actionError && (
            <div className={styles.noticeBanner} role="alert">
              <p className={styles.errorText}>{actionError}</p>
              <button type="button" className={styles.secondaryBtn} onClick={savedJobs.clearActionError}>
                Đóng
              </button>
            </div>
          )}

          <div className={styles.detailGrid}>
            <div className={styles.stack}>
              <section className={styles.card}>
                <h2 className={styles.sectionHeading}>Mô tả công việc</h2>
                <p className={styles.prose}>{job.description || 'Chưa có mô tả chi tiết.'}</p>
              </section>

              <section className={styles.card}>
                <h2 className={styles.sectionHeading}>Yêu cầu ứng viên</h2>
                <p className={styles.prose}>{job.requirements || 'Chưa có thông tin yêu cầu.'}</p>
                {job.skills.length > 0 && (
                  <div className={styles.badges}>
                    {job.skills.map((skill) => (
                      <span
                        key={skill.skillId}
                        className={`${styles.badge} ${skill.required ? '' : styles.badgeNeutral}`}
                      >
                        {skill.name}
                        {skill.required ? ' (Bắt buộc)' : ' (Ưu tiên)'}
                      </span>
                    ))}
                  </div>
                )}
              </section>

              <section className={styles.card}>
                <h2 className={styles.sectionHeading}>Quyền lợi</h2>
                <p className={styles.prose}>{job.benefits || 'Chưa cập nhật thông tin quyền lợi.'}</p>
              </section>
            </div>

            <aside className={styles.card}>
              <h2 className={styles.sectionHeading}>Thông tin doanh nghiệp</h2>
              <p>
                <strong>{job.company.name}</strong>
              </p>
              {job.company.industry && <p className={styles.meta}>Ngành: {job.company.industry}</p>}
              {job.company.location && <p className={styles.meta}>Trụ sở: {job.company.location}</p>}
              {job.company.description && <p className={styles.prose}>{job.company.description}</p>}
              {safeWebsiteUrl && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.backLink}
                >
                  Website doanh nghiệp ↗
                </a>
              )}
              {job.occupationTitle && (
                <p className={styles.meta}>
                  Nghề chuẩn hóa: <strong>{job.occupationTitle}</strong>
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
