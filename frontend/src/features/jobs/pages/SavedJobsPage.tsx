import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSavedJobs } from '../context/SavedJobsContext';
import {
  EXPERIENCE_LEVEL_LABELS,
  UNAVAILABLE_SAVED_JOB_LABEL,
  WORK_MODE_LABELS,
  formatDeadline,
  formatJobSalary,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

export default function SavedJobsPage() {
  const {
    items,
    isLoading,
    isRevalidating,
    loadVersion,
    error,
    actionError,
    pendingIds,
    reload,
    clearActionError,
    remove,
  } = useSavedJobs();

  // Require a fresh GET settlement after mount so cached titles never flash before revalidation.
  const [requiredLoadVersion] = useState(() => loadVersion + 1);
  const waitingForFreshData = isLoading || isRevalidating || loadVersion < requiredLoadVersion;

  // Always revalidate when entering SavedJobsPage so newly withdrawn jobs are redacted
  // and subsequently reapproved jobs are restored immediately (P1-01 / RC-03).
  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1 className={styles.heroTitle}>Việc làm đã lưu</h1>
          <p className={styles.heroSubtitle}>
            Theo dõi lại các tin tuyển dụng bạn quan tâm. Nếu một tin đã đóng, hết hạn hoặc bị tạm ẩn, nội dung sẽ được ẩn tự động và bạn vẫn có thể bỏ lưu bất cứ lúc nào.
          </p>
        </div>
        <div className={styles.heroActions}>
          <Link to="/jobs" className={styles.primaryBtn}>
            Tìm thêm việc làm
          </Link>
        </div>
      </header>

      {actionError && !waitingForFreshData && (
        <div className={styles.noticeBanner} role="alert">
          <p className={styles.errorText}>{actionError}</p>
          <button type="button" className={styles.secondaryBtn} onClick={clearActionError}>
            Đóng
          </button>
        </div>
      )}

      {waitingForFreshData ? (
        <section className={styles.stateCard} role="status" aria-busy="true">
          <p>Đang tải danh sách việc làm đã lưu…</p>
        </section>
      ) : error ? (
        <section className={styles.stateCard} role="alert">
          <p className={styles.errorText}>{error}</p>
          <button type="button" className={styles.secondaryBtn} onClick={reload}>
            Thử lại
          </button>
        </section>
      ) : items.length === 0 ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Bạn chưa lưu tin tuyển dụng nào</h2>
          <p className={styles.meta}>Hãy khám phá danh sách việc làm và lưu lại những cơ hội phù hợp để xem lại sau.</p>
          <Link to="/jobs" className={styles.primaryBtn}>
            Khám phá việc làm
          </Link>
        </section>
      ) : (
        <div className={styles.stack}>
          {items.map((item) => {
            const busy = pendingIds.has(item.jobId);
            if (!item.available) {
              return (
                <article key={item.jobId} className={styles.unavailableCard}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700 }}>{UNAVAILABLE_SAVED_JOB_LABEL}</p>
                    <p className={styles.meta}>Tin này đã đóng, hết hạn hoặc không còn được công khai.</p>
                  </div>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    disabled={busy}
                    onClick={() => void remove(item.jobId)}
                  >
                    Bỏ lưu
                  </button>
                </article>
              );
            }

            return (
              <article key={item.jobId} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <h2 className={styles.cardTitle}>
                      <Link to={`/jobs/${item.jobId}`}>{item.title}</Link>
                    </h2>
                    <p className={styles.meta}>
                      {item.companyName}
                      {item.location ? ` · ${item.location}` : ''}
                    </p>
                  </div>
                  {item.demo && <span className={`${styles.badge} ${styles.badgeDemo}`}>DEMO</span>}
                </div>

                <div className={styles.badges}>
                  {item.workMode && <span className={styles.badge}>{WORK_MODE_LABELS[item.workMode]}</span>}
                  {item.experienceLevel && (
                    <span className={`${styles.badge} ${styles.badgeNeutral}`}>
                      {EXPERIENCE_LEVEL_LABELS[item.experienceLevel]}
                    </span>
                  )}
                </div>

                <div className={styles.salary}>{formatJobSalary(item.salaryMin, item.salaryMax)}</div>
                <p className={styles.meta}>Hạn nộp: {formatDeadline(item.applicationDeadline)}</p>

                <div className={styles.cardFooter}>
                  <Link to={`/jobs/${item.jobId}`} className={styles.secondaryBtn}>
                    Xem chi tiết
                  </Link>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    disabled={busy}
                    onClick={() => void remove(item.jobId)}
                  >
                    Bỏ lưu
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
