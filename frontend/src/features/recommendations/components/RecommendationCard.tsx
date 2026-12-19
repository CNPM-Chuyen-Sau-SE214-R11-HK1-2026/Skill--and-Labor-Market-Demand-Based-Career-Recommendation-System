import React from 'react';
import { Link } from 'react-router-dom';
import { ComparisonChoice } from './ComparisonSelection';
import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { CareerRecommendationItem } from '../types/recommendation.types';
import { ScoreBar } from './ScoreBar';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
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

function formatExplanation(raw: string): string {
  const match = raw.match(
    /^(\d+)\s+of\s+(\d+)\s+required skills matched;\s*demand and preference fit:\s*([\d.]+)\s+and\s+([\d.]+)\.?$/i
  );
  if (!match) {
    return raw;
  }
  const [, matched, total, demand, pref] = match;
  return `Đã đáp ứng ${matched}/${total} kỹ năng yêu cầu; điểm nhu cầu thị trường đạt ${demand}/100 và mức khớp nguyện vọng đạt ${pref}%.`;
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

      {item.explanation && (
        <p className={styles.explanation}>{formatExplanation(item.explanation)}</p>
      )}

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
