import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { RecommendationCard } from '../components/RecommendationCard';
import { useRecommendations } from '../hooks/useRecommendations';
import { DEFAULT_RECOMMENDATIONS_LIMIT } from '../services/recommendationService';
import styles from './RecommendationsPage.module.css';

export const RecommendationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    recommendations,
    isLoading,
    isNoSkillsError,
    noSkillsMessage,
    error,
    reload,
  } = useRecommendations(DEFAULT_RECOMMENDATIONS_LIMIT);

  return (
    <div className={`container ${styles.pageContainer}`}>
      <header className={styles.heroCard}>
        <div className={styles.heroContent}>
          <div className={styles.heroText}>
            <h1 className={styles.pageTitle}>Top 10 gợi ý nghề nghiệp phù hợp</h1>
            <p className={styles.pageSubtitle}>
              Danh sách nghề nghiệp được xếp hạng dựa trên hồ sơ kỹ năng cá nhân, nhu cầu thị trường lao động và nguyện vọng nghề nghiệp của bạn.
            </p>
          </div>
          <div className={styles.heroActions}>
            <Link to="/recommendations/history" className={styles.secondaryLink}>Lịch sử gợi ý</Link>
            <Link to="/profile" className={styles.profileLink}>
              Cập nhật hồ sơ &amp; kỹ năng
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={reload}
              disabled={isLoading}
            >
              Tải lại gợi ý
            </Button>
          </div>
        </div>
      </header>

      {isLoading ? (
        <Card className={styles.stateCard}>
          <LoadingSpinner text="Đang phân tích hồ sơ và tải Top 10 gợi ý nghề nghiệp..." />
        </Card>
      ) : isNoSkillsError ? (
        <Card as="section" className={styles.guidanceCard}>
          <span className={styles.guidanceBadge}>Cần bổ sung kỹ năng</span>
          <h2 className={styles.stateTitle}>
            Bạn chưa khai báo kỹ năng để hệ thống gợi ý nghề nghiệp
          </h2>
          <p className={styles.stateDescription}>
            {noSkillsMessage ||
              'Hệ thống cần ít nhất một kỹ năng trong hồ sơ cá nhân để đối sánh với danh mục nghề nghiệp và nhu cầu thị trường.'}
          </p>
          <p className={styles.stateHint}>
            Hãy vào trang hồ sơ cá nhân, thêm các kỹ năng hiện có kèm mức độ thành thạo, sau đó quay lại đây để xem Top 10 nghề nghiệp phù hợp nhất.
          </p>
          <div className={styles.stateActions}>
            <Button type="button" onClick={() => navigate('/profile')}>
              Cập nhật kỹ năng
            </Button>
            <Button type="button" variant="outline" onClick={reload}>
              Thử tải lại
            </Button>
          </div>
        </Card>
      ) : error ? (
        <Card as="section" className={styles.stateCard}>
          <Alert type="error" message={error} />
          <div className={styles.stateActions}>
            <Button type="button" variant="outline" onClick={reload}>
              Thử lại
            </Button>
            <Link to="/profile" className={styles.secondaryLink}>
              Quay lại hồ sơ cá nhân
            </Link>
          </div>
        </Card>
      ) : recommendations.length === 0 ? (
        <Card as="section" className={styles.stateCard}>
          <h2 className={styles.stateTitle}>Chưa có gợi ý nghề nghiệp phù hợp</h2>
          <p className={styles.stateDescription}>
            Hiện chưa tìm thấy nghề nghiệp nào phù hợp với tập kỹ năng và nguyện vọng bạn đã khai báo. Bạn có thể bổ sung thêm kỹ năng hoặc điều chỉnh nguyện vọng nghề nghiệp rồi thử lại.
          </p>
          <div className={styles.stateActions}>
            <Button type="button" onClick={() => navigate('/profile')}>
              Cập nhật kỹ năng
            </Button>
            <Button type="button" variant="outline" onClick={reload}>
              Tải lại
            </Button>
          </div>
        </Card>
      ) : (
        <section aria-label="Danh sách Top 10 nghề nghiệp gợi ý" className={styles.listSection}>
          <div className={styles.summaryBar}>
            <span>
              Hiển thị <strong>{recommendations.length}</strong> nghề nghiệp được xếp hạng cao nhất cho hồ sơ của bạn
            </span>
          </div>
          <div className={styles.resultsLayout}><div className={styles.cardsList}>
            {recommendations.map((item, index) => (
              <RecommendationCard
                key={item.occupationId}
                item={item}
                displayRank={index + 1}
              />
            ))}
          </div><aside className={styles.readingGuide}><h2>Cách đọc kết quả</h2>
            <h3>Điểm tổng hợp</h3><p>Dùng để xếp thứ tự các nghề theo hồ sơ của bạn.</p>
            <h3>Khớp kỹ năng</h3><p>Tỷ lệ đáp ứng yêu cầu kỹ năng của từng nghề. Mở phân tích để xem kỹ năng cần bổ sung.</p>
          </aside></div>
        </section>
      )}
    </div>
  );
};

export default RecommendationsPage;
