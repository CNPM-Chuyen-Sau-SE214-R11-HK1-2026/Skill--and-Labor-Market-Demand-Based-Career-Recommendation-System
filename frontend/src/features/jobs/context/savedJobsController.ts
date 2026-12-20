import type { SavedJobItem } from '../types/job.types';

export interface SavedJobsSnapshot {
  items: SavedJobItem[];
  isLoading: boolean;
  isRevalidating: boolean;
  hasLoaded: boolean;
  loadVersion: number;
  error: string | null;
  actionError: string | null;
  actionErrorJobId: number | null;
  pendingIds: ReadonlySet<number>;
}

export interface SavedJobsControllerDeps {
  getSavedJobs: (signal?: AbortSignal) => Promise<SavedJobItem[]>;
  saveJob: (jobId: number) => Promise<SavedJobItem>;
  removeSavedJob: (jobId: number) => Promise<void>;
  extractErrorMessage: (cause: unknown, fallback: string) => string;
  isAborted: (cause: unknown) => boolean;
  onChange: (snapshot: SavedJobsSnapshot) => void;
}

export interface SavedJobsController {
  getSnapshot: () => SavedJobsSnapshot;
  setEnabled: (nextEnabled: boolean) => void;
  reload: () => void;
  clearActionError: () => void;
  isSaved: (jobId: number) => boolean;
  toggle: (jobId: number) => Promise<boolean>;
  remove: (jobId: number) => Promise<boolean>;
  dispose: () => void;
}

const DEFAULT_LOAD_ERROR = 'Không thể tải danh sách việc làm đã lưu.';
const DEFAULT_SAVE_ERROR = 'Không thể lưu việc làm. Vui lòng thử lại.';
const DEFAULT_REMOVE_ERROR = 'Không thể bỏ lưu việc làm. Vui lòng thử lại.';

function createInitialSnapshot(enabled: boolean): SavedJobsSnapshot {
  return {
    items: [],
    isLoading: enabled,
    isRevalidating: false,
    hasLoaded: false,
    loadVersion: 0,
    error: null,
    actionError: null,
    actionErrorJobId: null,
    pendingIds: new Set<number>(),
  };
}

export function createSavedJobsController(
  deps: SavedJobsControllerDeps,
  initialEnabled = false
): SavedJobsController {
  let enabled = initialEnabled;
  let disposed = false;
  let mutationEpoch = 0;
  let pendingRevalidation = false;
  let activeGetController: AbortController | null = null;
  const locks = new Set<number>();
  let snapshot: SavedJobsSnapshot = createInitialSnapshot(initialEnabled);

  const emit = (patch: Partial<SavedJobsSnapshot>) => {
    if (disposed) return;
    snapshot = { ...snapshot, ...patch };
    deps.onChange(snapshot);
  };

  const abortActiveGet = () => {
    if (activeGetController) {
      activeGetController.abort();
      activeGetController = null;
    }
  };

  const load = () => {
    if (!enabled || disposed) return;
    abortActiveGet();
    const controller = new AbortController();
    activeGetController = controller;
    const startEpoch = mutationEpoch;

    emit({ isLoading: true, error: null });

    void deps
      .getSavedJobs(controller.signal)
      .then((result) => {
        if (disposed || controller.signal.aborted) return;
        if (activeGetController === controller) {
          activeGetController = null;
        }
        // Discard stale GET responses that started before a newer mutation.
        if (startEpoch !== mutationEpoch || locks.size > 0) {
          if (pendingRevalidation && locks.size === 0) {
            pendingRevalidation = false;
            load();
          }
          return;
        }
        pendingRevalidation = false;
        emit({
          items: result,
          hasLoaded: true,
          error: null,
          isLoading: false,
          isRevalidating: false,
          loadVersion: snapshot.loadVersion + 1,
        });
      })
      .catch((cause: unknown) => {
        if (disposed || controller.signal.aborted || deps.isAborted(cause)) return;
        if (activeGetController === controller) {
          activeGetController = null;
        }
        if (startEpoch !== mutationEpoch || locks.size > 0) {
          if (pendingRevalidation && locks.size === 0) {
            pendingRevalidation = false;
            load();
          }
          return;
        }
        pendingRevalidation = false;
        emit({
          error: deps.extractErrorMessage(cause, DEFAULT_LOAD_ERROR),
          isLoading: false,
          isRevalidating: false,
          loadVersion: snapshot.loadVersion + 1,
        });
      });
  };

  const flushPendingRevalidation = () => {
    if (!disposed && enabled && locks.size === 0 && pendingRevalidation) {
      pendingRevalidation = false;
      load();
    }
  };

  const setEnabled = (nextEnabled: boolean) => {
    if (disposed) return;
    if (!nextEnabled) {
      enabled = false;
      pendingRevalidation = false;
      mutationEpoch += 1;
      locks.clear();
      abortActiveGet();
      emit(createInitialSnapshot(false));
      return;
    }
    enabled = true;
    pendingRevalidation = false;
    mutationEpoch += 1;
    locks.clear();
    abortActiveGet();
    snapshot = createInitialSnapshot(true);
    deps.onChange(snapshot);
    load();
  };

  const reload = () => {
    if (disposed) return;
    if (!enabled) {
      emit({ actionError: null, actionErrorJobId: null });
      return;
    }
    emit({
      actionError: null,
      actionErrorJobId: null,
      isRevalidating: true,
    });
    if (locks.size > 0) {
      // Queue revalidation so it always executes once active mutations finish.
      pendingRevalidation = true;
      return;
    }
    pendingRevalidation = false;
    load();
  };

  const clearActionError = () => {
    if (disposed) return;
    if (snapshot.actionError !== null || snapshot.actionErrorJobId !== null) {
      emit({ actionError: null, actionErrorJobId: null });
    }
  };

  const isSaved = (jobId: number): boolean =>
    !snapshot.error && snapshot.hasLoaded && snapshot.items.some((item) => item.jobId === jobId);

  const toggle = async (jobId: number): Promise<boolean> => {
    if (
      disposed ||
      !enabled ||
      snapshot.isLoading ||
      snapshot.isRevalidating ||
      snapshot.error !== null ||
      !snapshot.hasLoaded ||
      locks.has(jobId)
    ) {
      return false;
    }

    const currentlySaved = snapshot.items.some((item) => item.jobId === jobId);
    locks.add(jobId);
    mutationEpoch += 1;
    abortActiveGet();
    emit({
      actionError: null,
      actionErrorJobId: null,
      pendingIds: new Set(locks),
    });

    try {
      if (currentlySaved) {
        await deps.removeSavedJob(jobId);
        if (!disposed) {
          emit({
            items: snapshot.items.filter((item) => item.jobId !== jobId),
          });
        }
      } else {
        const created = await deps.saveJob(jobId);
        if (!disposed) {
          emit({
            items: [created, ...snapshot.items.filter((item) => item.jobId !== jobId)],
          });
        }
      }
      return true;
    } catch (cause: unknown) {
      if (!disposed) {
        emit({
          actionError: deps.extractErrorMessage(
            cause,
            currentlySaved ? DEFAULT_REMOVE_ERROR : DEFAULT_SAVE_ERROR
          ),
          actionErrorJobId: jobId,
        });
      }
      return false;
    } finally {
      locks.delete(jobId);
      if (!disposed) {
        emit({ pendingIds: new Set(locks) });
        flushPendingRevalidation();
      }
    }
  };

  const remove = async (jobId: number): Promise<boolean> => {
    if (disposed || !enabled || locks.has(jobId)) {
      return false;
    }

    locks.add(jobId);
    mutationEpoch += 1;
    abortActiveGet();
    emit({
      actionError: null,
      actionErrorJobId: null,
      pendingIds: new Set(locks),
    });

    try {
      await deps.removeSavedJob(jobId);
      if (!disposed) {
        emit({
          items: snapshot.items.filter((item) => item.jobId !== jobId),
        });
      }
      return true;
    } catch (cause: unknown) {
      if (!disposed) {
        emit({
          actionError: deps.extractErrorMessage(cause, DEFAULT_REMOVE_ERROR),
          actionErrorJobId: jobId,
        });
      }
      return false;
    } finally {
      locks.delete(jobId);
      if (!disposed) {
        emit({ pendingIds: new Set(locks) });
        flushPendingRevalidation();
      }
    }
  };

  const dispose = () => {
    disposed = true;
    pendingRevalidation = false;
    locks.clear();
    abortActiveGet();
  };

  return {
    getSnapshot: () => snapshot,
    setEnabled,
    reload,
    clearActionError,
    isSaved,
    toggle,
    remove,
    dispose,
  };
}
