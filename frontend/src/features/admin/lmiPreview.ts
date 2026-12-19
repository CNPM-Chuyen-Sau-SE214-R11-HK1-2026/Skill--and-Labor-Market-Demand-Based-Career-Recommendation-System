import { parseLmiBatch, type LmiItem } from './model';

export interface ValidatedLmiPreview {
    source: string;
    items: readonly Readonly<LmiItem>[];
}

export function createLmiPreview(source: string): ValidatedLmiPreview {
    const parsed = parseLmiBatch(source);
    const items = parsed.items.map(item => Object.freeze({ ...item }));
    return Object.freeze({ source, items: Object.freeze(items) });
}

export function isCurrentLmiPreview(source: string, preview: ValidatedLmiPreview | null): preview is ValidatedLmiPreview {
    return preview !== null && preview.source === source;
}
