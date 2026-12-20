import type { UserRole } from '../types/auth';

export const ROLE_ADMIN: UserRole = 'ROLE_ADMIN';
export const ROLE_CANDIDATE: UserRole = 'ROLE_CANDIDATE';

export const ADMIN_HOME_PATH = '/admin';
export const CANDIDATE_HOME_PATH = '/dashboard';

const GUEST_ONLY_PREFIXES = ['/login', '/register'] as const;
const ADMIN_ONLY_PREFIXES = ['/admin'] as const;
const CANDIDATE_ONLY_PREFIXES = ['/dashboard', '/profile', '/recommendations'] as const;

export interface RedirectLocationLike {
  pathname?: string;
  search?: string;
  hash?: string;
}

export interface AuthRedirectState {
  from?: RedirectLocationLike | string;
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isSafeInternalPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//');
}

export function homePathForRole(role?: UserRole | null): string {
  return role === ROLE_ADMIN ? ADMIN_HOME_PATH : CANDIDATE_HOME_PATH;
}

export function canRoleAccessPath(role: UserRole | null | undefined, pathname: string): boolean {
  if (!role || !isSafeInternalPath(pathname)) {
    return false;
  }

  if (GUEST_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return false;
  }

  if (ADMIN_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return role === ROLE_ADMIN;
  }

  if (CANDIDATE_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return role === ROLE_CANDIDATE;
  }

  return true;
}

function extractRedirectTarget(state: unknown): { pathname: string; fullPath: string } | null {
  if (!state || typeof state !== 'object' || !('from' in state)) {
    return null;
  }

  const { from } = state as AuthRedirectState;

  if (typeof from === 'string') {
    const trimmed = from.trim();
    if (!isSafeInternalPath(trimmed)) return null;
    const pathname = trimmed.split(/[?#]/, 1)[0] || '/';
    return { pathname, fullPath: trimmed };
  }

  if (from && typeof from === 'object' && typeof from.pathname === 'string') {
    const pathname = from.pathname.trim();
    if (!isSafeInternalPath(pathname)) return null;
    const search = typeof from.search === 'string' ? from.search : '';
    const hash = typeof from.hash === 'string' ? from.hash : '';
    return { pathname, fullPath: `${pathname}${search}${hash}` };
  }

  return null;
}

export function resolvePostLoginPath(role: UserRole | null | undefined, state: unknown): string {
  const target = extractRedirectTarget(state);
  if (target && canRoleAccessPath(role, target.pathname)) {
    return target.fullPath;
  }
  return homePathForRole(role);
}
