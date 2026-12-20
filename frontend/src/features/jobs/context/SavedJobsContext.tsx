import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import {
  extractJobErrorMessage,
  getSavedJobs,
  isJobRequestAborted,
  removeSavedJob,
  saveJob,
} from '../services/jobService';
import type { SavedJobItem } from '../types/job.types';

interface SavedJobsState {
  items: SavedJobItem[];
  isLoading: boolean;
  error: string | null;
  pendingIds: ReadonlySet<number>;
  reload: () => void;
  isSaved: (jobId: number) => boolean;
  toggle: (jobId: number) => Promise<boolean>;
  remove: (jobId: number) => Promise<void>;
}

const SavedJobsContext = createContext<SavedJobsState | null>(null);

export function SavedJobsProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const enabled = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const [items, setItems] = useState<SavedJobItem[]>([]);
  const [isLoading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(new Set());
  const locks = useRef(new Set<number>());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(() => {
    if (locks.current.size === 0) {
      setRevision((value) => value + 1);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getSavedJobs(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setItems(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isJobRequestAborted(cause)) {
          setError(extractJobErrorMessage(cause, 'Không thể tải danh sách việc làm đã lưu.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled, revision]);

  const isSaved = useCallback(
    (jobId: number) => items.some((item) => item.jobId === jobId),
    [items]
  );

  const toggle = async (jobId: number): Promise<boolean> => {
    if (!enabled || isLoading || error || locks.current.has(jobId)) return false;
    locks.current.add(jobId);
    setPendingIds(new Set(locks.current));
    try {
      if (items.some((item) => item.jobId === jobId)) {
        await removeSavedJob(jobId);
        if (alive.current) {
          setItems((previous) => previous.filter((item) => item.jobId !== jobId));
        }
      } else {
        const created = await saveJob(jobId);
        if (alive.current) {
          setItems((previous) => [created, ...previous.filter((item) => item.jobId !== jobId)]);
        }
      }
      return true;
    } finally {
      locks.current.delete(jobId);
      if (alive.current) setPendingIds(new Set(locks.current));
    }
  };

  const remove = async (jobId: number): Promise<void> => {
    if (!enabled || locks.current.has(jobId)) return;
    locks.current.add(jobId);
    setPendingIds(new Set(locks.current));
    try {
      await removeSavedJob(jobId);
      if (alive.current) {
        setItems((previous) => previous.filter((item) => item.jobId !== jobId));
      }
    } finally {
      locks.current.delete(jobId);
      if (alive.current) setPendingIds(new Set(locks.current));
    }
  };

  return (
    <SavedJobsContext.Provider
      value={{ items, isLoading, error, pendingIds, reload, isSaved, toggle, remove }}
    >
      {children}
    </SavedJobsContext.Provider>
  );
}

export function useSavedJobs(): SavedJobsState {
  const context = useContext(SavedJobsContext);
  if (!context) throw new Error('SavedJobsProvider is required.');
  return context;
}
