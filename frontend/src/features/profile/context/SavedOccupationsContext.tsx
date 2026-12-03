import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { extractProfileErrorMessage, isRequestAbortedError } from '../services/profileService';
import { getSavedOccupations, removeSavedOccupation, saveOccupation } from '../services/savedOccupationService';
import type { SavedOccupation } from '../types/savedOccupation.types';

interface SavedOccupationsState {
  items: SavedOccupation[];
  isLoading: boolean;
  error: string | null;
  pendingIds: ReadonlySet<number>;
  reload: () => void;
  toggle: (occupationId: number) => Promise<boolean>;
}

const SavedOccupationsContext = createContext<SavedOccupationsState | null>(null);

export function SavedOccupationsProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const enabled = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const [items, setItems] = useState<SavedOccupation[]>([]);
  const [isLoading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(new Set());
  const locks = useRef(new Set<number>());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const reload = useCallback(() => {
    if (locks.current.size === 0) setRevision(value => value + 1);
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
    void getSavedOccupations(controller.signal).then(result => {
      if (!controller.signal.aborted) setItems(result);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted && !isRequestAbortedError(cause)) {
        setError(extractProfileErrorMessage(cause, 'Không thể tải danh sách nghề đã lưu.'));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [enabled, revision]);

  const toggle = async (occupationId: number) => {
    if (!enabled || isLoading || error || locks.current.has(occupationId)) return false;
    locks.current.add(occupationId);
    setPendingIds(new Set(locks.current));
    try {
      if (items.some(item => item.occupationId === occupationId)) {
        await removeSavedOccupation(occupationId);
        if (alive.current) setItems(previous => previous.filter(item => item.occupationId !== occupationId));
      } else {
        const saved = await saveOccupation(occupationId);
        if (alive.current) setItems(previous => [saved, ...previous.filter(item => item.occupationId !== occupationId)]);
      }
      return true;
    } finally {
      locks.current.delete(occupationId);
      if (alive.current) setPendingIds(new Set(locks.current));
    }
  };

  return <SavedOccupationsContext.Provider value={{ items, isLoading, error, pendingIds, reload, toggle }}>
    {children}
  </SavedOccupationsContext.Provider>;
}

export function useSavedOccupations() {
  const context = useContext(SavedOccupationsContext);
  if (!context) throw new Error('SavedOccupationsProvider is required.');
  return context;
}
