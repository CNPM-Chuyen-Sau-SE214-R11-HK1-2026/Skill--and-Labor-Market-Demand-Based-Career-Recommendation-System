import React from 'react';
import { formatScore } from '../../../utils/formatters';
import styles from './ScoreBar.module.css';

export type ScoreBarTone = 'primary' | 'success' | 'info';

export interface ScoreBarProps {
  label: string;
  value: number;
  suffix?: string;
  tone?: ScoreBarTone;
}

export const ScoreBar: React.FC<ScoreBarProps> = ({
  label,
  value,
  suffix = '%',
  tone = 'primary',
}) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  const fillWidth = Math.max(0, Math.min(100, safeValue));

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>
          {formatScore(safeValue)}
          {suffix}
        </span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuenow={safeValue}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`${styles.fill} ${styles[tone]}`}
          style={{ width: `${fillWidth}%` }}
        />
      </div>
    </div>
  );
};

export default ScoreBar;
