import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { defaultAdminPreferences, parseAdminPreferences } from './adminPreferences';
import type { AdminPreferences } from './adminPreferences';

const PreferencesContext = createContext<{
    preferences: AdminPreferences;
    setPreferences: Dispatch<SetStateAction<AdminPreferences>>;
} | null>(null);

export function AdminPreferencesProvider({ userId, children }: { userId: number; children: ReactNode }) {
    const key = `careerrec-admin-preferences:${userId}`;
    const [preferences, setPreferences] = useState(() => {
        try {
            return parseAdminPreferences(localStorage.getItem(key));
        } catch {
            return { ...defaultAdminPreferences };
        }
    });

    const previous = useRef(preferences);
    useLayoutEffect(() => {
        const stored = previous.current;
        previous.current = preferences;
        const save = () => {
            try {
                localStorage.setItem(key, JSON.stringify(preferences));
            } catch {
                // Preferences remain usable for the current session.
            }
        };
        // Coalesce continuous drag updates; discrete settings must survive immediate reload.
        const widthOnly = stored.sidebarWidth !== preferences.sidebarWidth
            && stored.collapsed === preferences.collapsed && stored.density === preferences.density
            && stored.reducedMotion === preferences.reducedMotion && stored.refreshSeconds === preferences.refreshSeconds;
        if (!widthOnly) {
            save();
            return;
        }
        const timer = window.setTimeout(save, 180);
        window.addEventListener('pagehide', save);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('pagehide', save);
        };
    }, [key, preferences]);

    return <PreferencesContext.Provider value={{ preferences, setPreferences }}>{children}</PreferencesContext.Provider>;
}

export function useAdminPreferences() {
    const context = useContext(PreferencesContext);
    if (!context) throw new Error('AdminPreferencesProvider is required');
    return context;
}
