import { useState } from 'react';
import { Button } from '../../../components/common/Button';
import { useSavedOccupations } from '../context/SavedOccupationsContext';
import { extractProfileErrorMessage } from '../services/profileService';
import styles from './SaveOccupationButton.module.css';

interface SaveOccupationButtonProps {
  occupationId: number;
  occupationTitle: string;
  /** default: full label; compact: icon + short label ("Lưu nghề" / "Bỏ lưu"); icon: icon only. */
  variant?: 'default' | 'compact' | 'icon';
}

export function SaveOccupationButton({
  occupationId,
  occupationTitle,
  variant = 'default',
}: SaveOccupationButtonProps) {
  const { items, isLoading, error, pendingIds, reload, toggle } = useSavedOccupations();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = items.some(item => item.occupationId === occupationId);
  const pending = pendingIds.has(occupationId);

  const handleToggle = async () => {
    setFeedback(null);
    setFailed(false);
    try {
      if (await toggle(occupationId)) setFeedback(saved ? 'Đã bỏ lưu nghề.' : 'Đã lưu nghề quan tâm.');
    } catch (cause: unknown) {
      setFailed(true);
      setFeedback(extractProfileErrorMessage(cause, 'Không thể cập nhật nghề quan tâm. Vui lòng thử lại.'));
    }
  };

  if (variant === 'icon') {
    const label = isLoading
      ? 'Đang tải trạng thái lưu'
      : pending
        ? 'Đang cập nhật'
        : error
          ? 'Thử tải lại trạng thái lưu nghề'
          : `${saved ? 'Bỏ lưu' : 'Lưu'} nghề ${occupationTitle}`;
    return (
      <div className={styles.iconControl}>
        <button
          type="button"
          className={`${styles.iconBtn} ${saved ? styles.iconBtnSaved : ''} ${error ? styles.iconBtnError : ''}`}
          aria-pressed={error ? undefined : saved}
          aria-label={label}
          title={feedback ?? label}
          disabled={isLoading || pending || (Boolean(error) && pendingIds.size > 0)}
          onClick={() => (error ? reload() : void handleToggle())}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        {failed && feedback && (
          <span role="alert" className={`${styles.feedback} ${styles.error}`}>
            {feedback}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'compact' && !error) {
    const label = isLoading ? 'Đang tải…' : pending ? 'Đang lưu…' : saved ? 'Bỏ lưu' : 'Lưu nghề';
    return <div className={styles.control}>
      <button
        type="button"
        className={`${styles.compactBtn} ${saved ? styles.compactSaved : ''}`}
        aria-pressed={saved}
        aria-label={`${saved ? 'Bỏ lưu' : 'Lưu'} nghề ${occupationTitle}`}
        disabled={isLoading || pending}
        onClick={() => void handleToggle()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {saved
            ? <path d="M6 6l12 12M18 6 6 18" />
            : <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />}
        </svg>
        {label}
      </button>
      {failed && feedback && <span role="alert" className={`${styles.feedback} ${styles.error}`}>{feedback}</span>}
    </div>;
  }

  const disabledReason = isLoading
    ? 'Đang tải trạng thái lưu nghề'
    : pending
      ? 'Đang cập nhật trạng thái lưu nghề'
      : undefined;

  return <div className={styles.control}>
    {error ? <>
      <span className={`${styles.feedback} ${styles.error}`}>Chưa tải được trạng thái lưu nghề.</span>
      <Button
        variant="outline"
        onClick={reload}
        disabled={pendingIds.size > 0}
        title={pendingIds.size > 0 ? 'Đang xử lý yêu cầu lưu nghề khác' : undefined}
      >
        Thử tải nghề đã lưu
      </Button>
    </> : <Button
      type="button"
      variant="outline"
      className={saved ? styles.savedOutlineBtn : undefined}
      aria-pressed={saved}
      aria-label={`${saved ? 'Bỏ lưu' : 'Lưu'} nghề ${occupationTitle}`}
      disabled={isLoading || pending}
      title={disabledReason}
      onClick={() => void handleToggle()}
    >
      {isLoading ? 'Đang tải trạng thái lưu...' : pending ? 'Đang cập nhật...' : saved ? 'Bỏ lưu nghề' : 'Lưu nghề quan tâm'}
    </Button>}
    {feedback && <span role={failed ? 'alert' : 'status'} className={`${styles.feedback} ${failed ? styles.error : ''}`}>{feedback}</span>}
  </div>;
}
