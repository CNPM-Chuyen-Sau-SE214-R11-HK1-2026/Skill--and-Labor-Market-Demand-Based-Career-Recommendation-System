export const SIDEBAR_PINNED_STORAGE_KEY = 'careerrec-sidebar-pinned';

type StorageReader = Pick<Storage, 'getItem'>;
type StorageWriter = Pick<Storage, 'setItem'>;

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readSidebarPinned(storage: StorageReader | null = getDefaultStorage()): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(SIDEBAR_PINNED_STORAGE_KEY);
    if (raw === 'false' || raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeSidebarPinned(
  pinned: boolean,
  storage: StorageWriter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SIDEBAR_PINNED_STORAGE_KEY, String(pinned));
  } catch {
    // Ignore storage access errors
  }
}
