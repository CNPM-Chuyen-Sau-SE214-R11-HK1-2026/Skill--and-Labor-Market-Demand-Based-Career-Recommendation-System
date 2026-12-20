import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { JobScoreBreakdown } from '../components/JobScoreBreakdown';
import { useSavedJobs } from '../context/SavedJobsContext';
import {
  extractJobErrorMessage,
  getRecommendedJobs,
  isJobRequestAborted,
} from '../services/jobService';
import type { JobRecommendationListResponse } from '../types/job.types';
import {
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODE_LABELS,
  formatDeadline,
  formatJobSalary,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

export default function RecommendedJobsPage() {
  const savedJobs = useSavedJobs();
  const [result, setResult] = useState<JobRecommendationListResponse | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getRecommendedJobs(10, undefined, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setResult(res);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isJobRequestAborted(cause)) {
          setError(extractJobErrorMessage(cause, 'Không thể tải danh sách việc làm gợi ý.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1 className={styles.heroTitle}>Việc làm gợi ý phù hợp</h1>
          <p className={styles.heroSubtitle}>
            Hệ thống chỉ xếp hạng dựa trên bằng chứng thực từ kỹ năng đã khai báo, nghề đã lưu và nguyện vọng rõ ràng trong hồ sơ của bạn.
          </p>
        </div>
        <div className={styles.heroActions}>
          <Link to="/profile" className={styles.secondaryBtn}>
            Cập nhật hồ sơ
          </Link>
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={isLoading}
            onClick={() => setReloadKey((k) => k + 1)}
          >
            Tải lại gợi ý
          </button>
        </div>
      </header>

      {isLoading ? (
        <section className={styles.stateCard} role="status" aria-busy="true">
          <p>Đang đối chiếu hồ sơ với các tin tuyển dụng đang mở…</p>
        </section>
      ) : error ? (
        <section className={styles.stateCard} role="alert">
          <h2 className={styles.sectionHeading}>Không thể tải gợi ý việc làm</h2>
          <p className={styles.errorText}>{error}</p>
          <button type="button" className={styles.secondaryBtn} onClick={() => setReloadKey((k) => k + 1)}>
            Thử lại
          </button>
        </section>
      ) : !result || result.status === 'NO_ACTIVE_JOBS' ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Chưa có tin tuyển dụng đang hoạt động</h2>
          <p className={styles.meta}>
            {result?.message || 'Hiện chưa có tin tuyển dụng hợp lệ để hệ thống đối sánh và gợi ý.'}
          </p>
          <Link to="/jobs" className={styles.secondaryBtn}>
            Mở trang tìm việc làm
          </Link>
        </section>
      ) : result.status === 'INSUFFICIENT_PROFILE' ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Cần bổ sung dữ liệu hồ sơ để gợi ý việc làm</h2>
          <p className={styles.meta}>{result.message}</p>
          <div className={styles.heroActions}>
            <Link to="/profile" className={styles.primaryBtn}>
              Bổ sung kỹ năng &amp; nguyện vọng
            </Link>
            <Link to="/jobs" className={styles.secondaryBtn}>
              Khám phá tất cả việc làm
            </Link>
          </div>
        </section>
      ) : result.status === 'NO_MATCH' || result.items.length === 0 ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Chưa tìm thấy việc làm khớp với hồ sơ hiện tại</h2>
          <p className={styles.meta}>{result.message}</p>
          <div className={styles.heroActions}>
            <Link to="/profile" className={styles.primaryBtn}>
              Điều chỉnh hồ sơ
            </Link>
            <Link to="/jobs" className={styles.secondaryBtn}>
              Xem toàn bộ tin tuyển dụng
            </Link>
          </div>
        </section>
      ) : (
        <div className={styles.stack}>
          <p className={styles.meta}>{result.message}</p>
          {savedJobs.error && (
            <div className={styles.noticeBanner} role="alert">
              <p className={styles.errorText}>
                Không thể xác định trạng thái việc làm đã lưu: {savedJobs.error}
              </p>
              <button type="button" className={styles.secondaryBtn} onClick={savedJobs.reload}>
                Tải lại trạng thái lưu
              </button>
            </div>
          )}
          {result.items.map((item) => {
            const saved = savedJobs.isSaved(item.jobId);
            const busy = savedJobs.pendingIds.has(item.jobId);
            const savedStateLoading = savedJobs.isLoading || savedJobs.isRevalidating;
            const savedStateError = savedJobs.error !== null;
            const actionError =
              savedJobs.actionErrorJobId === item.jobId ? savedJobs.actionError : null;
            const handleToggle = () => {
              if (busy) return;
              if (savedStateError) {
                savedJobs.reload();
                return;
              }
              if (savedStateLoading) return;
              void savedJobs.toggle(item.jobId);
            };
            return (
              <article key={item.jobId} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <div className={styles.badges}>
                      <span className={styles.badge}>#{item.rank}</span>
                      <span className={styles.badge}>{WORK_MODE_LABELS[item.workMode]}</span>
                      {item.experienceLevel && (
                        <span className={`${styles.badge} ${styles.badgeNeutral}`}>
                          {EXPERIENCE_LEVEL_LABELS[item.experienceLevel]}
                        </span>
                      )}
                      {item.demo && <span className={`${styles.badge} ${styles.badgeDemo}`}>DEMO</span>}
                    </div>
                    <h2 className={styles.cardTitle} style={{ marginTop: 6 }}>
                      <Link to={`/jobs/${item.jobId}`}>{item.title}</Link>
                    </h2>
                    <p className={styles.meta}>
                      {item.companyName}
                      {item.location ? ` · ${item.location}` : ''}
                      {` · Hạn nộp: ${formatDeadline(item.applicationDeadline)}`}
                    </p>
                  </div>
                  <div className={styles.scoreBox}>
                    <span className={styles.meta}>Mức phù hợp</span>
                    <span className={styles.scoreValue}>{item.finalScore}/100</span>
                  </div>
                </div>

                <div className={styles.salary}>{formatJobSalary(item.salaryMin, item.salaryMax)}</div>
                <JobScoreBreakdown item={item} />

                <div className={styles.cardFooter}>
                  <Link to={`/jobs/${item.jobId}`} className={styles.secondaryBtn}>
                    Xem chi tiết
                  </Link>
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
                </div>
                {actionError && (
                  <p className={styles.errorText} role="alert">
                    {actionError}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
