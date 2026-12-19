import { createContext, useContext, useEffect, useState } from 'react';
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

    useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                localStorage.setItem(key, JSON.stringify(preferences));
            } catch {
                // Preferences remain usable for the current session.
            }
        }, 180);
        return () => window.clearTimeout(timer);
    }, [key, preferences]);

    return <PreferencesContext.Provider value={{ preferences, setPreferences }}>{children}</PreferencesContext.Provider>;
}

export function useAdminPreferences() {
    const context = useContext(PreferencesContext);
    if (!context) throw new Error('AdminPreferencesProvider is required');
    return context;
}
