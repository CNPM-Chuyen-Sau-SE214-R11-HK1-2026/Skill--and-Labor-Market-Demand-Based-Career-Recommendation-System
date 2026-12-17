import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Badge } from '../../../components/common/Badge';
import type { BadgeTone } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { ScoreBar } from '../components/ScoreBar';
import { useSkillGap } from '../hooks/useSkillGap';
import type {
  MatchedSkillItem,
  MissingSkillItem,
} from '../types/recommendation.types';
import styles from './SkillGapPage.module.css';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { localizeSkillGapNote } from '../utils/localizeRecommendationText';

function formatPercentage(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatWeight(weight: number | null | undefined): string | null {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) {
    return null;
  }
  return weight.toFixed(2);
}

function getPriorityTone(priority: string | null | undefined): BadgeTone {
  switch (priority?.toUpperCase()) {
    case 'CRITICAL':
    case 'HIGH':
      return 'danger';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'info';
    default:
      return 'neutral';
  }
}

function formatPriorityLabel(priority: string): string {
  switch (priority.toUpperCase()) {
    case 'CRITICAL':
      return 'Ưu tiên rất cao (CRITICAL)';
    case 'HIGH':
      return 'Ưu tiên cao (HIGH)';
    case 'MEDIUM':
      return 'Ưu tiên trung bình (MEDIUM)';
    case 'LOW':
      return 'Ưu tiên thấp (LOW)';
    default:
      return `Ưu tiên: ${priority}`;
  }
}

function formatImportanceLabel(importance: string): string {
  switch (importance.toUpperCase()) {
    case 'HIGH':
      return 'Mức quan trọng: Cao (HIGH)';
    case 'MEDIUM':
      return 'Mức quan trọng: Trung bình (MEDIUM)';
    case 'LOW':
      return 'Mức quan trọng: Thấp (LOW)';
    case 'ESSENTIAL':
      return 'Cốt lõi (ESSENTIAL)';
    case 'OPTIONAL':
      return 'Bổ trợ (OPTIONAL)';
    default:
      return importance;
  }
}

const MatchedSkillRow: React.FC<{ skill: MatchedSkillItem }> = ({ skill }) => {
  const formattedWeight = formatWeight(skill.importanceWeight);
  const localizedNote = localizeSkillGapNote(skill.recommendationNote);

  return (
    <li className={styles.skillItem}>
      <div className={styles.skillHeader}>
        <span className={styles.skillName}>{skill.name}</span>
        <div className={styles.badgesRow}>
          {skill.userProficiency && (
            <Badge tone="success">Trình độ: {skill.userProficiency}</Badge>
          )}
          {skill.requiredImportance && (
            <Badge tone="info">{formatImportanceLabel(skill.requiredImportance)}</Badge>
          )}
          {formattedWeight !== null && (
            <Badge tone="neutral">Trọng số: {formattedWeight}</Badge>
          )}
        </div>
      </div>
      {localizedNote && (
        <p className={styles.skillNote}>{localizedNote}</p>
      )}
    </li>
  );
};

const MissingSkillRow: React.FC<{ skill: MissingSkillItem }> = ({ skill }) => {
  const formattedWeight = formatWeight(skill.importanceWeight);
  const localizedNote = localizeSkillGapNote(skill.recommendationNote);

  return (
    <li className={styles.skillItem}>
      <div className={styles.skillHeader}>
        <span className={styles.skillName}>{skill.name}</span>
        <div className={styles.badgesRow}>
          {skill.priority && (
            <Badge tone={getPriorityTone(skill.priority)}>
              {formatPriorityLabel(skill.priority)}
            </Badge>
          )}
          {skill.requiredImportance && (
            <Badge tone="info">{formatImportanceLabel(skill.requiredImportance)}</Badge>
          )}
          {formattedWeight !== null && (
            <Badge tone="neutral">Trọng số: {formattedWeight}</Badge>
          )}
        </div>
      </div>
      {localizedNote && (
        <p className={styles.skillNote}>{localizedNote}</p>
      )}
    </li>
  );
};

export const SkillGapPage: React.FC = () => {
  const { occupationId: rawOccupationId } = useParams<{ occupationId: string }>();
  const {
    skillGap,
    isLoading,
    isInvalidId,
    isNotFound,
    error,
    reload,
  } = useSkillGap(rawOccupationId);

  const matchedSkills = skillGap?.matchedSkills ?? [];
  const missingEssentialSkills = skillGap?.missingEssentialSkills ?? [];
  const missingOptionalSkills = skillGap?.missingOptionalSkills ?? [];

  return (
    <div className={`container ${styles.pageContainer}`}>
      <div className={styles.breadcrumbBar}>
        <Link to="/recommendations" className={styles.backLink}>
          ← Quay lại danh sách gợi ý
        </Link>
        <Link to="/profile" className={styles.profileLink}>
          Cập nhật kỹ năng cá nhân
        </Link>
      </div>

      {isInvalidId ? (
        <Card as="section" className={styles.stateCard}>
          <h1 className={styles.stateTitle}>Mã nghề nghiệp không hợp lệ</h1>
          <p className={styles.stateDescription}>
            Đường dẫn không chứa mã nghề nghiệp hợp lệ. Vui lòng quay lại danh sách gợi ý để chọn một nghề nghiệp cần phân tích.
          </p>
          <div className={styles.stateActions}>
            <Link to="/recommendations" className={styles.primaryActionLink}>
              Về danh sách gợi ý
            </Link>
          </div>
        </Card>
      ) : isLoading ? (
        <Card className={styles.stateCard}>
          <LoadingSpinner text="Đang tải phân tích khoảng cách kỹ năng..." />
        </Card>
      ) : isNotFound ? (
        <Card as="section" className={styles.stateCard}>
          <Badge tone="warning">404 Not Found</Badge>
          <h1 className={styles.stateTitle}>Không tìm thấy nghề nghiệp yêu cầu</h1>
          <p className={styles.stateDescription}>
            Nghề nghiệp này không tồn tại trong hệ thống hoặc đã bị gỡ khỏi danh mục. Vui lòng quay lại danh sách gợi ý để chọn nghề khác.
          </p>
          <div className={styles.stateActions}>
            <Link to="/recommendations" className={styles.primaryActionLink}>
              Quay lại danh sách gợi ý
            </Link>
          </div>
        </Card>
      ) : error || !skillGap ? (
        <Card as="section" className={styles.stateCard}>
          <Alert
            type="error"
            message={
              error ||
              'Không thể tải dữ liệu phân tích khoảng cách kỹ năng. Vui lòng thử lại.'
            }
          />
          <div className={styles.stateActions}>
            <Button type="button" variant="outline" onClick={reload}>
              Thử lại
            </Button>
            <Link to="/recommendations" className={styles.secondaryActionLink}>
              Quay lại danh sách gợi ý
            </Link>
          </div>
        </Card>
      ) : (
        <>
          <header className={styles.heroCard}>
            <div className={styles.stateActions}>
              <SaveOccupationButton occupationId={skillGap.occupationId} occupationTitle={skillGap.occupationTitle} />
              <Link to={`/recommendations/compare?ids=${skillGap.occupationId}`}>Chọn để so sánh</Link>
              <Link to="/recommendations/history">Lịch sử gợi ý</Link>
            </div>
            <div className={styles.heroTop}>
              <div className={styles.heroInfo}>
                <span className={styles.eyebrow}>Chẩn đoán khoảng cách kỹ năng</span>
                <h1 className={styles.pageTitle}>{skillGap.occupationTitle}</h1>
              </div>
              <div className={styles.matchBox} aria-label="Tỷ lệ đáp ứng kỹ năng">
                <span className={styles.matchLabel}>Tỷ lệ phù hợp kỹ năng</span>
                <span className={styles.matchValue}>
                  {formatPercentage(skillGap.matchPercentage)}%
                </span>
              </div>
            </div>

            <div className={styles.matchBarWrapper}>
              <ScoreBar
                label="Mức độ đáp ứng kỹ năng tổng thể"
                value={skillGap.matchPercentage}
                suffix="%"
                tone="primary"
              />
            </div>

            <div className={styles.statsGrid}>
              <div className={styles.statBox}>
                <span className={styles.statCount}>{matchedSkills.length}</span>
                <span className={styles.statLabel}>Kỹ năng đã đáp ứng</span>
              </div>
              <div className={styles.statBox}>
                <span className={`${styles.statCount} ${styles.statDanger}`}>
                  {missingEssentialSkills.length}
                </span>
                <span className={styles.statLabel}>Kỹ năng cốt lõi còn thiếu</span>
              </div>
              <div className={styles.statBox}>
                <span className={`${styles.statCount} ${styles.statWarning}`}>
                  {missingOptionalSkills.length}
                </span>
                <span className={styles.statLabel}>Kỹ năng bổ trợ còn thiếu</span>
              </div>
            </div>
          </header>

          <div className={styles.groupsStack}>
            {/* Group 1: Matched Skills */}
            <Card as="section" className={styles.groupCard}>
              <div className={styles.groupHeader}>
                <div>
                  <h2 className={styles.groupTitle}>
                    Kỹ năng đã đáp ứng ({matchedSkills.length})
                  </h2>
                  <p className={styles.groupSubtitle}>
                    Các kỹ năng trong hồ sơ của bạn khớp với yêu cầu của nghề nghiệp này.
                  </p>
                </div>
                <Badge tone="success">Đã có</Badge>
              </div>

              {matchedSkills.length === 0 ? (
                <p className={styles.emptyGroupMessage}>
                  Hồ sơ hiện tại của bạn chưa có kỹ năng nào trùng khớp với nghề nghiệp này.
                </p>
              ) : (
                <ul className={styles.skillsList}>
                  {matchedSkills.map((skill) => (
                    <MatchedSkillRow key={skill.skillId} skill={skill} />
                  ))}
                </ul>
              )}
            </Card>

            {/* Group 2: Missing Essential Skills */}
            <Card as="section" className={styles.groupCard}>
              <div className={styles.groupHeader}>
                <div>
                  <h2 className={styles.groupTitle}>
                    Kỹ năng cốt lõi còn thiếu ({missingEssentialSkills.length})
                  </h2>
                  <p className={styles.groupSubtitle}>
                    Nhóm kỹ năng bắt buộc cần ưu tiên bổ sung để đáp ứng yêu cầu chính của nghề.
                  </p>
                </div>
                <Badge tone="danger">Cốt lõi</Badge>
              </div>

              {missingEssentialSkills.length === 0 ? (
                <p className={styles.emptyGroupMessage}>
                  Bạn đã đáp ứng toàn bộ kỹ năng cốt lõi được yêu cầu cho nghề nghiệp này.
                </p>
              ) : (
                <ul className={styles.skillsList}>
                  {missingEssentialSkills.map((skill) => (
                    <MissingSkillRow key={skill.skillId} skill={skill} />
                  ))}
                </ul>
              )}
            </Card>

            {/* Group 3: Missing Optional Skills */}
            <Card as="section" className={styles.groupCard}>
              <div className={styles.groupHeader}>
                <div>
                  <h2 className={styles.groupTitle}>
                    Kỹ năng bổ trợ còn thiếu ({missingOptionalSkills.length})
                  </h2>
                  <p className={styles.groupSubtitle}>
                    Các kỹ năng mở rộng giúp tăng lợi thế cạnh tranh khi ứng tuyển.
                  </p>
                </div>
                <Badge tone="warning">Bổ trợ</Badge>
              </div>

              {missingOptionalSkills.length === 0 ? (
                <p className={styles.emptyGroupMessage}>
                  Không có kỹ năng bổ trợ nào còn thiếu cho nghề nghiệp này.
                </p>
              ) : (
                <ul className={styles.skillsList}>
                  {missingOptionalSkills.map((skill) => (
                    <MissingSkillRow key={skill.skillId} skill={skill} />
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default SkillGapPage;
