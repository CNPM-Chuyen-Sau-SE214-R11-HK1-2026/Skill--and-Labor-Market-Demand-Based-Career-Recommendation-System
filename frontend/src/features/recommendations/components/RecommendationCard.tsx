import React from 'react';
import { Link } from 'react-router-dom';
import { ComparisonChoice } from './ComparisonSelection';
import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { CareerRecommendationItem } from '../types/recommendation.types';
import { ScoreBar } from './ScoreBar';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { localizeRecommendationExplanation } from '../utils/localizeRecommendationText';
import { marketEvidenceLabel } from '../../../types/marketEvidence';
import styles from './RecommendationCard.module.css';

export interface RecommendationCardProps {
  item: CareerRecommendationItem;
  displayRank: number;
}

function formatScore(score: number): string {
  if (!Number.isFinite(score)) {
    return '0';
  }
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  item,
  displayRank,
}) => {
  const rankNumber =
    typeof item.rank === 'number' && Number.isFinite(item.rank) && item.rank > 0
      ? item.rank
      : displayRank;

  const hasSkillsSummary =
    typeof item.matchedSkillsCount === 'number' &&
    typeof item.totalRequiredSkillsCount === 'number';
  const localizedExplanation = localizeRecommendationExplanation(item.explanation);

  return (
    <Card as="article" className={styles.card}>
      <div className={styles.topRow}>
        <div className={styles.titleBlock}>
          <div className={styles.metaRow}>
            <span className={styles.rankBadge}>#{rankNumber}</span>

            {item.groupName && <Badge tone="info">{item.groupName}</Badge>}
          </div>
          <h2 className={styles.title}>{item.occupationTitle}</h2>
        </div>

        <div className={styles.finalScoreBox} aria-label="Điểm tổng hợp">
          <span className={styles.finalScoreLabel}>Điểm phù hợp</span>
          <span className={styles.finalScoreValue}>
            {formatScore(item.finalScore)}
            <span className={styles.finalScoreUnit}>/100</span>
          </span>
        </div>
      </div>

      <div className={styles.highlightsRow}>
        {item.marketGrowth && (
          <Badge tone="success" className={styles.growthBadge}>
            Thị trường: {item.marketGrowth}
          </Badge>
        )}
        {hasSkillsSummary && (
          <Badge tone="neutral">
            Khớp {item.matchedSkillsCount}/{item.totalRequiredSkillsCount} kỹ năng
          </Badge>
        )}
      </div>

      <div className={styles.breakdownGrid}>
        <ScoreBar
          label="Khớp kỹ năng"
          value={item.scoreBreakdown.skillMatchPct}
          suffix="%"
          tone="primary"
        />
        <ScoreBar
          label="Nhu cầu thị trường"
          value={item.scoreBreakdown.demandScore}
          suffix=""
          tone="success"
        />
        <ScoreBar
          label="Khớp nguyện vọng"
          value={item.scoreBreakdown.preferenceMatchPct}
          suffix="%"
          tone="info"
        />
      </div>

      {localizedExplanation && (
        <p className={styles.explanation}>{localizedExplanation}</p>
      )}
      {item.marketEvidence && <p className={styles.explanation}>{marketEvidenceLabel(item.marketEvidence)}</p>}

      <div className={styles.footer}>
        {item.scoreBreakdown.formula ? (
          <span className={styles.formulaText}>
            Công thức: {item.scoreBreakdown.formula}
          </span>
        ) : (
          <span />
        )}

        <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
        <ComparisonChoice id={item.occupationId} title={item.occupationTitle} />
        <Link
          to={`/jobs?occupationId=${item.occupationId}`}
          className={styles.skillGapLink}
        >
          Việc làm liên quan
        </Link>
        <Link
          to={`/recommendations/${item.occupationId}/skill-gap`}
          className={styles.skillGapLink}
        >
          Xem khoảng cách kỹ năng →
        </Link>
      </div>
    </Card>
  );
};

export default RecommendationCard;
