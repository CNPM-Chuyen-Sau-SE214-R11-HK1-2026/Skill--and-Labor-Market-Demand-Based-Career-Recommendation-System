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
import {
  createSavedJobsController,
  type SavedJobsController,
  type SavedJobsSnapshot,
} from './savedJobsController';

interface SavedJobsState extends SavedJobsSnapshot {
  reload: () => void;
  clearActionError: () => void;
  isSaved: (jobId: number) => boolean;
  toggle: (jobId: number) => Promise<boolean>;
  remove: (jobId: number) => Promise<boolean>;
}

const SavedJobsContext = createContext<SavedJobsState | null>(null);

export function SavedJobsProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const enabled = isAuthenticated && user?.role === 'ROLE_CANDIDATE';

  const [snapshot, setSnapshot] = useState<SavedJobsSnapshot>(() => ({
    items: [],
    isLoading: enabled,
    isRevalidating: false,
    hasLoaded: false,
    loadVersion: 0,
    error: null,
    actionError: null,
    actionErrorJobId: null,
    pendingIds: new Set<number>(),
  }));

  const controllerRef = useRef<SavedJobsController | null>(null);

  useEffect(() => {
    const controller = createSavedJobsController(
      {
        getSavedJobs,
        saveJob,
        removeSavedJob,
        extractErrorMessage: extractJobErrorMessage,
        isAborted: isJobRequestAborted,
        onChange: setSnapshot,
      },
      false
    );
    controllerRef.current = controller;
    controller.setEnabled(enabled);
    return () => {
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [enabled]);

  const reload = useCallback(() => {
    controllerRef.current?.reload();
  }, []);

  const clearActionError = useCallback(() => {
    controllerRef.current?.clearActionError();
  }, []);

  const isSaved = useCallback(
    (jobId: number) =>
      !snapshot.error && snapshot.hasLoaded && snapshot.items.some((item: SavedJobItem) => item.jobId === jobId),
    [snapshot.error, snapshot.hasLoaded, snapshot.items]
  );

  const toggle = useCallback(
    (jobId: number): Promise<boolean> =>
      controllerRef.current ? controllerRef.current.toggle(jobId) : Promise.resolve(false),
    []
  );

  const remove = useCallback(
    (jobId: number): Promise<boolean> =>
      controllerRef.current ? controllerRef.current.remove(jobId) : Promise.resolve(false),
    []
  );

  return (
    <SavedJobsContext.Provider
      value={{ ...snapshot, reload, clearActionError, isSaved, toggle, remove }}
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
