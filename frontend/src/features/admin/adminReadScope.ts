export type CatalogKind = 'occupation' | 'skill';

export function taxonomyRequestKey(kind: CatalogKind, query: string, page: number, version: number, routeKey = '') {
    return JSON.stringify([routeKey, kind, query, page, version]);
}

export function currentResult<T extends { key: string }>(result: T | undefined, key: string): T | undefined {
    return result?.key === key ? result : undefined;
}

export function deleteCatalogItem(
    api: { deleteOccupation(id: number): Promise<unknown>; deleteSkill(id: number): Promise<unknown> },
    kind: CatalogKind,
    id: number,
) {
    return kind === 'occupation' ? api.deleteOccupation(id) : api.deleteSkill(id);
}

export function canLoadRegionalHistory(occupationId: string, region: string, catalog?: { id: string; values: string[] }) {
    return Boolean(occupationId && region.trim() && catalog?.id === occupationId && catalog.values.includes(region));
}
