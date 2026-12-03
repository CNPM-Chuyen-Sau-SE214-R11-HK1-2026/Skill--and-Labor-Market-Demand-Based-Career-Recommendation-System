import { useState } from 'react';
import { Button } from '../../../components/common/Button';
import { useSavedOccupations } from '../context/SavedOccupationsContext';
import { extractProfileErrorMessage } from '../services/profileService';
import styles from './SaveOccupationButton.module.css';

interface SaveOccupationButtonProps {
  occupationId: number;
  occupationTitle: string;
}

export function SaveOccupationButton({ occupationId, occupationTitle }: SaveOccupationButtonProps) {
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

  return <div className={styles.control}>
    {error ? <>
      <span className={`${styles.feedback} ${styles.error}`}>Chưa tải được trạng thái lưu nghề.</span>
      <Button variant="outline" onClick={reload} disabled={pendingIds.size > 0}>Thử tải nghề đã lưu</Button>
    </> : <Button type="button" variant={saved ? 'secondary' : 'outline'}
      aria-pressed={saved} aria-label={`${saved ? 'Bỏ lưu' : 'Lưu'} nghề ${occupationTitle}`}
      disabled={isLoading || pending} onClick={() => void handleToggle()}>
      {isLoading ? 'Đang tải trạng thái lưu...' : pending ? 'Đang cập nhật...' : saved ? 'Bỏ lưu nghề' : 'Lưu nghề quan tâm'}
    </Button>}
    {feedback && <span role={failed ? 'alert' : 'status'} className={`${styles.feedback} ${failed ? styles.error : ''}`}>{feedback}</span>}
  </div>;
}
