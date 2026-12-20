const fields = new Set([
    'occupationCode', 'occupationId', 'region', 'snapshotDate', 'demandScore',
    'growthRatePct', 'openJobPostingsCount', 'competitiveIndex',
]);
const textual = new Set(['occupationCode', 'region', 'snapshotDate']);
const required = ['region', 'snapshotDate', 'demandScore'];
export const lmiCsvTemplate = 'occupationCode,region,snapshotDate,demandScore,growthRatePct,openJobPostingsCount,competitiveIndex\r\n';

/** Chuyển CSV thành cùng định dạng lô JSON để dùng chung kiểm tra và xem trước. */
export function lmiCsvToJson(input: string): string {
    const rows: string[][] = [];
    let row: string[] = [];
    let value = '';
    let state: 'plain' | 'quoted' | 'closed' = 'plain';
    const finishCell = () => {
        row.push(value.trim());
        value = '';
        state = 'plain';
    };
    const finishRow = () => {
        finishCell();
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (rows.length > 501) throw new Error('Mỗi lô CSV chỉ được chứa tối đa 500 bản ghi.');
    };
    const csv = input.replace(/^\uFEFF/, '');
    for (let i = 0; i < csv.length; i++) {
        const character = csv[i];
        if (state === 'quoted') {
            if (character !== '"') value += character;
            else if (csv[i + 1] === '"') {
                value += '"';
                i++;
            } else state = 'closed';
        } else if (character === ',') finishCell();
        else if (character === '\r' || character === '\n') {
            finishRow();
            if (character === '\r' && csv[i + 1] === '\n') i++;
        } else if (state === 'closed' || (character === '"' && value.length > 0)) {
            throw new Error('Dấu ngoặc kép trong tệp CSV không hợp lệ.');
        } else if (character === '"') state = 'quoted';
        else value += character;
    }
    if (state === 'quoted') throw new Error('Tệp CSV có ô chưa đóng dấu ngoặc kép.');
    finishRow();

    const [header, ...records] = rows;
    if (!header || new Set(header).size !== header.length || header.some(key => !fields.has(key))
            || required.some(key => !header.includes(key))
            || (!header.includes('occupationCode') && !header.includes('occupationId'))) {
        throw new Error('Tiêu đề CSV không hợp lệ. Hãy dùng tệp mẫu để đối chiếu tên cột.');
    }
    if (!records.length) throw new Error('Tệp CSV chưa có bản ghi.');
    const items = records.map((cells, index) => {
        if (cells.length !== header.length) throw new Error(`Bản ghi CSV ${index + 1} không khớp số cột.`);
        return Object.fromEntries(header.flatMap<[string, string | number]>((key, column) => {
            const cell = cells[column];
            if (!cell) return [];
            if (textual.has(key)) return [[key, cell]];
            if (!/^[+-]?\d+(?:\.\d+)?$/.test(cell) || !Number.isFinite(Number(cell))) {
                throw new Error(`Bản ghi CSV ${index + 1}, cột ${key} phải là số dùng dấu chấm thập phân.`);
            }
            return [[key, Number(cell)]];
        }));
    });
    return JSON.stringify({ items }, null, 2);
}
