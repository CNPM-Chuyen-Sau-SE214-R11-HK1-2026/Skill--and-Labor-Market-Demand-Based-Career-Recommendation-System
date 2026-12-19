export const refreshIntervals = [0, 30, 60, 120] as const;

export interface AdminPreferences {
    collapsed: boolean;
    sidebarWidth: number;
    density: 'comfortable' | 'compact';
    reducedMotion: boolean;
    refreshSeconds: typeof refreshIntervals[number];
}

export const defaultAdminPreferences: AdminPreferences = {
    collapsed: false,
    sidebarWidth: 236,
    density: 'comfortable',
    reducedMotion: false,
    refreshSeconds: 30,
};

export function parseAdminPreferences(raw: string | null): AdminPreferences {
    try {
        const value = JSON.parse(raw ?? 'null') as Partial<AdminPreferences> | null;
        if (!value) return { ...defaultAdminPreferences };
        const width = value.sidebarWidth;
        const refresh = value.refreshSeconds;
        return {
            collapsed: value.collapsed === true,
            sidebarWidth: typeof width === 'number' && Number.isFinite(width)
                ? Math.round(Math.max(208, Math.min(320, width))) : defaultAdminPreferences.sidebarWidth,
            density: value.density === 'compact' ? 'compact' : 'comfortable',
            reducedMotion: value.reducedMotion === true,
            refreshSeconds: refresh !== undefined && refreshIntervals.includes(refresh) ? refresh : 30,
        };
    } catch {
        return { ...defaultAdminPreferences };
    }
}
