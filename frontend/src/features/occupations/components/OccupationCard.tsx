import { useAuth } from '../../../hooks/useAuth';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { ComparisonChoice } from '../../recommendations/components/ComparisonSelection';
import { Link } from 'react-router-dom';
import type { OccupationSummary } from '../types/occupation.types';
import { formatPercent, formatVndRange } from '../utils/formatters';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function OccupationCard({ occupation }: { occupation: OccupationSummary }) {
  const { user } = useAuth();
  const { id, title, groupName, demandScore, growthRatePct, averageSalaryMin, averageSalaryMax } = occupation;

  return (
    <article className="occupation-card">
      <div className="career-title">
        <div>
          {groupName && <p className="occupation-card__group" style={{ marginBottom: '0.25rem' }}>{groupName}</p>}
          <h3><Link to={`/occupations/${id}`}>{title}</Link></h3>
        </div>
        {user?.role === 'ROLE_CANDIDATE' && (
          <SaveOccupationButton occupationId={id} occupationTitle={title} variant="icon" />
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        {demandScore !== null && <span className="occupation-demand">Nhu cầu {number.format(demandScore)}/100</span>}
        {growthRatePct !== null && (
          <span
            style={{
              background: 'var(--color-success-bg, #ecfdf5)',
              color: 'var(--color-success, #059669)',
              borderRadius: '7px',
              padding: '5px 8px',
              fontSize: '0.8rem',
              fontWeight: 650,
              whiteSpace: 'nowrap',
            }}
          >
            {formatPercent(growthRatePct)}
          </span>
        )}
      </div>
      <div className="occupation-card__salary">
        <span>Mức lương tham chiếu</span>
        <strong>{formatVndRange(averageSalaryMin, averageSalaryMax)}</strong>
      </div>
      <div className="occupation-card__bottom">
        {user?.role === 'ROLE_CANDIDATE' ? (
          <ComparisonChoice id={id} title={title} />
        ) : (
          <span />
        )}
        <Link className="text-link" to={`/occupations/${id}`} aria-label={`Xem chi tiết ${title}`}>Xem chi tiết →</Link>
      </div>
    </article>
  );
}
