import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { useSavedJobs } from '../context/SavedJobsContext';
import type { JobSummary } from '../types/job.types';
import {
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODE_LABELS,
  formatDeadline,
  formatJobSalary,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

export function JobCard({ job }: { job: JobSummary }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const savedJobs = useSavedJobs();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const saved = isCandidate && savedJobs.isSaved(job.id);
  const busy = savedJobs.pendingIds.has(job.id);
  const savedStateLoading = isCandidate && (savedJobs.isLoading || savedJobs.isRevalidating);
  const savedStateError = isCandidate && savedJobs.error !== null;
  const actionError =
    isCandidate && savedJobs.actionErrorJobId === job.id ? savedJobs.actionError : null;

  const handleToggle = () => {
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
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h2 className={styles.cardTitle}>
            <Link to={`/jobs/${job.id}`}>{job.title}</Link>
          </h2>
          <p className={styles.meta}>
            {job.companyName}
            {job.location ? ` · ${job.location}` : ''}
          </p>
        </div>
        {job.demo && <span className={`${styles.badge} ${styles.badgeDemo}`}>DEMO</span>}
      </div>

      <div className={styles.badges}>
        <span className={styles.badge}>{WORK_MODE_LABELS[job.workMode]}</span>
        {job.experienceLevel && (
          <span className={`${styles.badge} ${styles.badgeNeutral}`}>
            {EXPERIENCE_LEVEL_LABELS[job.experienceLevel]}
          </span>
        )}
        {job.companyIndustry && (
          <span className={`${styles.badge} ${styles.badgeNeutral}`}>{job.companyIndustry}</span>
        )}
      </div>

      <div className={styles.salary}>{formatJobSalary(job.salaryMin, job.salaryMax)}</div>
      <p className={styles.meta}>Hạn nộp: {formatDeadline(job.applicationDeadline)}</p>

      {job.skills.length > 0 && (
        <div className={styles.badges} aria-label="Kỹ năng yêu cầu">
          {job.skills.slice(0, 5).map((skill) => (
            <span
              key={skill.skillId}
              className={`${styles.badge} ${skill.required ? '' : styles.badgeNeutral}`}
            >
              {skill.name}
            </span>
          ))}
          {job.skills.length > 5 && (
            <span className={`${styles.badge} ${styles.badgeNeutral}`}>
              +{job.skills.length - 5}
            </span>
          )}
        </div>
      )}

      <div className={styles.cardFooter}>
        <Link to={`/jobs/${job.id}`} className={styles.secondaryBtn}>
          Xem chi tiết
        </Link>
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
      {actionError && (
        <p className={styles.errorText} role="alert">
          {actionError}
        </p>
      )}
    </article>
  );
}
