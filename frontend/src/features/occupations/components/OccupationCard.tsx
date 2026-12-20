import { useAuth } from '../../../hooks/useAuth';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { ComparisonChoice } from '../../recommendations/components/ComparisonSelection';
import { Link, useLocation } from 'react-router-dom';
import { ROLE_CANDIDATE } from '../../../routes/roleRouting';
import type { OccupationSummary } from '../types/occupation.types';
import { formatPercent, formatScore, formatVndRange } from '../../../utils/formatters';

export function OccupationCard({ occupation }: { occupation: OccupationSummary }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const isCandidate = isAuthenticated && user?.role === ROLE_CANDIDATE;
  const { id, title, groupName, demandScore, growthRatePct, averageSalaryMin, averageSalaryMax } = occupation;

  return (
    <article className="occupation-card">
      <div className="career-title">
        <div>
          {groupName && <p className="occupation-card__group" style={{ marginBottom: '0.25rem' }}>{groupName}</p>}
          <h3><Link to={`/occupations/${id}`}>{title}</Link></h3>
        </div>
        {isCandidate && (
          <SaveOccupationButton occupationId={id} occupationTitle={title} variant="icon" />
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        {demandScore !== null && <span className="occupation-demand">Nhu cầu {formatScore(demandScore)}/100</span>}
        {growthRatePct !== null && (
          <span className="occupation-growth">
            {formatPercent(growthRatePct)}
          </span>
        )}
      </div>
      <div className="occupation-card__salary">
        <span>Mức lương tham chiếu</span>
        <strong>{formatVndRange(averageSalaryMin, averageSalaryMax)}</strong>
      </div>
      <div className="occupation-card__bottom">
        {isCandidate ? (
          <ComparisonChoice id={id} title={title} />
        ) : !isAuthenticated ? (
          <Link className="occupation-card__guest-action" to="/login" state={{ from: location }}>
            Đăng nhập để lưu / so sánh
          </Link>
        ) : (
          <span />
        )}
        <Link className="text-link" to={`/occupations/${id}`} aria-label={`Xem chi tiết ${title}`}>Xem chi tiết →</Link>
      </div>
    </article>
  );
}
