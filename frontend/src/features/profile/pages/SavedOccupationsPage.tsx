import { ComparisonChoice } from '../../recommendations/components/ComparisonSelection';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Button } from '../../../components/common/Button';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { SaveOccupationButton } from '../components/SaveOccupationButton';
import { useSavedOccupations } from '../context/SavedOccupationsContext';
import { formatScore } from '../../../utils/formatters';
import { formatRegionLabel } from '../../../utils/labels';
import styles from '../../../layouts/CandidateTools.module.css';

export default function SavedOccupationsPage() {
  const { items, isLoading, error, pendingIds, reload } = useSavedOccupations();
  return <div className={`container ${styles.page}`}>
    <header className={styles.panel}>
      <h1>Nghề đã lưu</h1>
      <p className={styles.muted}>Những nghề bạn quan tâm, sắp xếp mới lưu trước.</p>
      <div className={styles.actions}>
        <Button variant="outline" disabled={isLoading || pendingIds.size > 0} onClick={reload}>Tải lại danh sách</Button>
      </div>
    </header>
    {isLoading ? <LoadingSpinner text="Đang tải nghề đã lưu..." /> : error ?
      <section className={styles.panel}><Alert type="error" message={error} /><Button onClick={reload}>Thử lại</Button></section> :
      items.length === 0 ? <section className={styles.panel}>
        <h2>Bạn chưa lưu nghề nào</h2><p>Lưu những nghề bạn quan tâm từ gợi ý hoặc phân tích kỹ năng để xem lại tại đây.</p>
        <Link to="/recommendations">Tìm nghề phù hợp</Link>
      </section> : <>
        <p aria-live="polite">{items.length} nghề đã lưu</p>
        <div className={styles.savedGrid}>{items.map(item => {
          const groupLabel = item.groupName?.trim() || item.industry?.trim() || null;
          const regionLabel = item.demandScore != null && item.demandRegion?.trim()
            ? formatRegionLabel(item.demandRegion)
            : null;
          return <article key={item.occupationId} className={styles.panel}>
            <div className="career-title">
              <h2>{item.occupationTitle}</h2>
              <span className="career-demand">
                {item.demandScore == null ? 'Chưa có điểm nhu cầu' : `Nhu cầu ${formatScore(item.demandScore)}/100`}
              </span>
            </div>
            {groupLabel && <p className={styles.muted}>{groupLabel}</p>}
            {regionLabel && <p className={styles.muted}>Khu vực nhu cầu: {regionLabel}</p>}
            <p className={styles.muted}>Đã lưu lúc <time dateTime={item.savedAt}>{new Date(item.savedAt).toLocaleString('vi-VN')}</time></p>
            <div className={styles.actions}>
              <Link to={`/occupations/${item.occupationId}`}>Chi tiết nghề</Link>
              <Link to={`/recommendations/${item.occupationId}/skill-gap`}>Xem Skill Gap</Link>
              <ComparisonChoice id={item.occupationId} title={item.occupationTitle} />
              <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
            </div>
          </article>;
        })}</div>
      </>}
  </div>;
}
