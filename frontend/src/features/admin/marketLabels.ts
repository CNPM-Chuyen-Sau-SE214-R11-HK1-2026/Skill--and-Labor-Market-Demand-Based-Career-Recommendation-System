const regions: Record<string, string> = {
    NATIONAL: 'Toàn quốc', HANOI: 'Hà Nội', HCMC: 'TP. Hồ Chí Minh', DANANG: 'Đà Nẵng',
};
const numbers = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export const regionLabel = (code: string) => regions[code] ?? code;
export const marketNumber = (value: number | null) => value === null ? 'Chưa có' : numbers.format(value);
export const snapshotLabel = (value: string) => value.split('-').reverse().join('/');
