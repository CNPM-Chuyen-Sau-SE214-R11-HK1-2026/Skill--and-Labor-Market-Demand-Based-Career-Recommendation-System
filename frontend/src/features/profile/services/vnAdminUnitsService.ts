import type { VnAdminProvince } from '../types/profile.types';

const VN_ADMIN_UNITS_URL = '/data/vn-admin-units.json';

let cachedProvinces: VnAdminProvince[] | null = null;
let inflightRequest: Promise<VnAdminProvince[]> | null = null;

function isValidProvinceArray(data: unknown): data is VnAdminProvince[] {
  return (
    Array.isArray(data) &&
    data.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as VnAdminProvince).Code === 'string' &&
        typeof (item as VnAdminProvince).FullName === 'string' &&
        Array.isArray((item as VnAdminProvince).Wards)
    )
  );
}

/**
 * Lazily fetches the post-2025 Vietnam administrative units JSON (34 provinces, 3321 wards)
 * on first access and caches it in memory so it is never bundled into the main JS chunk.
 */
export async function loadVnAdminUnits(): Promise<VnAdminProvince[]> {
  if (cachedProvinces) {
    return cachedProvinces;
  }

  if (!inflightRequest) {
    inflightRequest = fetch(VN_ADMIN_UNITS_URL)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Không thể tải danh mục tỉnh/thành phố (HTTP ${response.status}).`);
        }
        const json: unknown = await response.json();
        if (!isValidProvinceArray(json)) {
          throw new Error('Dữ liệu danh mục đơn vị hành chính không hợp lệ.');
        }
        cachedProvinces = json;
        return json;
      })
      .catch((error: unknown) => {
        inflightRequest = null;
        throw error;
      });
  }

  return inflightRequest;
}

export function getCachedVnAdminUnits(): VnAdminProvince[] | null {
  return cachedProvinces;
}
