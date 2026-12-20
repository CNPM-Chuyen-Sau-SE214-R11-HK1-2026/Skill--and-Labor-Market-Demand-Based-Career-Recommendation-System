import type { JobRecommendationItem } from '../types/job.types';
import styles from '../Jobs.module.css';

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function JobScoreBreakdown({ item }: { item: JobRecommendationItem }) {
  const { scoreBreakdown } = item;
  const rows = [
    ['Khớp kỹ năng (60%)', scoreBreakdown.skillMatchPct],
    ['Phù hợp nghề / ngành (20%)', scoreBreakdown.occupationAlignPct],
    ['Khớp nguyện vọng (20%)', scoreBreakdown.preferenceMatchPct],
  ] as const;

  return (
    <div className={styles.stack}>
      <div className={styles.scoreBreakdown}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.barItem}>
            <span>
              {label}: <strong>{value}%</strong>
            </span>
            <div className={styles.barTrack} aria-hidden="true">
              <div className={styles.barFill} style={{ width: `${clampPct(value)}%` }} />
            </div>
          </div>
        ))}
      </div>

      {item.matchedSkills.length > 0 && (
        <div className={styles.badges} aria-label="Kỹ năng đã khớp">
          {item.matchedSkills.map((skill) => (
            <span key={skill.skillId} className={`${styles.badge} ${styles.badgeSuccess}`}>
              ✓ {skill.name}
            </span>
          ))}
        </div>
      )}

      {item.missingSkills.length > 0 && (
        <div className={styles.badges} aria-label="Kỹ năng còn thiếu">
          {item.missingSkills.map((skill) => (
            <span key={skill.skillId} className={`${styles.badge} ${styles.badgeNeutral}`}>
              Còn thiếu: {skill.name}
            </span>
          ))}
        </div>
      )}

      {item.contributingCriteria.length > 0 && (
        <ul className={styles.criteriaList}>
          {item.contributingCriteria.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      )}

      {item.unmatchedOrMissingNotes && item.unmatchedOrMissingNotes.length > 0 && (
        <div>
          <p className={styles.notesHeading}>Ghi chú đối chiếu &amp; dữ liệu chưa khớp</p>
          <ul className={styles.criteriaList}>
            {item.unmatchedOrMissingNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {scoreBreakdown.skillCapApplied && (
        <p className={styles.filterHint}>
          Lưu ý: Điểm tổng hợp được giới hạn tối đa 40/100 vì chưa có kỹ năng chuẩn hóa khớp với tin này.
        </p>
      )}
    </div>
  );
}
