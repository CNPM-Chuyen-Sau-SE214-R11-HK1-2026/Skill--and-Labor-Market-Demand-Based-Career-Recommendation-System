import React from 'react';
import styles from './ScoreBar.module.css';

export type ScoreBarTone = 'primary' | 'success' | 'info';

export interface ScoreBarProps {
  label: string;
  value: number;
  suffix?: string;
  tone?: ScoreBarTone;
}

function formatScoreValue(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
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
          {formatScoreValue(safeValue)}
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
