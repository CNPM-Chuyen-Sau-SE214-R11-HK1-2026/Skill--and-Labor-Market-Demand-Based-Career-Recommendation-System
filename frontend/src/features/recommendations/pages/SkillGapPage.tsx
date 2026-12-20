import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Badge } from '../../../components/common/Badge';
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
import { formatScore } from '../../../utils/formatters';
import {
  formatImportanceLabel,
  formatPriorityLabel,
  formatProficiencyLabel,
  formatRelevanceLabel,
  getPriorityTone,
} from '../../../utils/labels';

const MatchedSkillRow: React.FC<{ skill: MatchedSkillItem }> = ({ skill }) => {
  const relevanceLabel = formatRelevanceLabel(skill.importanceWeight);
  const localizedNote = localizeSkillGapNote(skill.recommendationNote, formatRelevanceLabel);

  return (
    <li className={styles.skillItem}>
      <div className={styles.skillHeader}>
        <span className={styles.skillName}>{skill.name}</span>
        <div className={styles.badgesRow}>
          {skill.userProficiency && (
            <Badge tone="success">{formatProficiencyLabel(skill.userProficiency)}</Badge>
          )}
          {skill.requiredImportance && (
            <Badge tone="info">{formatImportanceLabel(skill.requiredImportance)}</Badge>
          )}
          {relevanceLabel && (
            <Badge tone="neutral">{relevanceLabel}</Badge>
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
  const relevanceLabel = formatRelevanceLabel(skill.importanceWeight);
  const localizedNote = localizeSkillGapNote(skill.recommendationNote, formatRelevanceLabel);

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
          {relevanceLabel && (
            <Badge tone="neutral">{relevanceLabel}</Badge>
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
          <Badge tone="warning">Không tìm thấy (404)</Badge>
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
            </div>
            <div className={styles.heroTop}>
              <div className={styles.heroInfo}>
                <span className={styles.eyebrow}>Chẩn đoán khoảng cách kỹ năng</span>
                <h1 className={styles.pageTitle}>{skillGap.occupationTitle}</h1>
              </div>
              <div className={styles.matchBox} aria-label="Tỷ lệ đáp ứng kỹ năng">
                <span className={styles.matchLabel}>Tỷ lệ phù hợp kỹ năng</span>
                <span className={styles.matchValue}>
                  {formatScore(skillGap.matchPercentage)}%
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
