import { apiClient } from '../../../api/client';
import type { VnAdminProvince, VnAdminWard } from '../types/profile.types';

let cachedProvinces: VnAdminProvince[] | null = null;
let inflightProvincesRequest: Promise<VnAdminProvince[]> | null = null;

const cachedWardsByProvince = new Map<string, VnAdminWard[]>();
const inflightWardsRequests = new Map<string, Promise<VnAdminWard[]>>();

function isValidAdminUnitArray(data: unknown): data is Array<{ code: string; name: string }> {
  return (
    Array.isArray(data) &&
    data.every((item) => {
      if (typeof item !== 'object' || item === null) {
        return false;
      }
      const record = item as Record<string, unknown>;
      return typeof record.code === 'string' && typeof record.name === 'string';
    })
  );
}

/**
 * Fetches the 34 Vietnam provinces/cities from GET /api/v1/locations/provinces
 * and caches the result in memory.
 */
export async function loadVnProvinces(): Promise<VnAdminProvince[]> {
  if (cachedProvinces) {
    return cachedProvinces;
  }

  if (!inflightProvincesRequest) {
    inflightProvincesRequest = apiClient
      .get<unknown>('/locations/provinces')
      .then((response) => {
        if (!isValidAdminUnitArray(response.data)) {
          throw new Error('Dữ liệu danh mục tỉnh/thành phố không hợp lệ.');
        }
        cachedProvinces = response.data;
        return response.data;
      })
      .catch((error: unknown) => {
        inflightProvincesRequest = null;
        throw error;
      });
  }

  return inflightProvincesRequest;
}

export function getCachedVnProvinces(): VnAdminProvince[] | null {
  return cachedProvinces;
}

/**
 * Fetches wards for the given province code from GET /api/v1/locations/provinces/{code}/wards
 * and caches results per province code in memory.
 */
export async function loadVnProvinceWards(provinceCode: string): Promise<VnAdminWard[]> {
  const normalizedCode = provinceCode.trim();
  if (!normalizedCode) {
    return [];
  }

  const cached = cachedWardsByProvince.get(normalizedCode);
  if (cached) {
    return cached;
  }

  let inflight = inflightWardsRequests.get(normalizedCode);
  if (!inflight) {
    inflight = apiClient
      .get<unknown>(`/locations/provinces/${encodeURIComponent(normalizedCode)}/wards`)
      .then((response) => {
        if (!isValidAdminUnitArray(response.data)) {
          throw new Error('Dữ liệu danh mục phường/xã không hợp lệ.');
        }
        cachedWardsByProvince.set(normalizedCode, response.data);
        inflightWardsRequests.delete(normalizedCode);
        return response.data;
      })
      .catch((error: unknown) => {
        inflightWardsRequests.delete(normalizedCode);
        throw error;
      });
    inflightWardsRequests.set(normalizedCode, inflight);
  }

  return inflight;
}

export function getCachedVnProvinceWards(provinceCode: string): VnAdminWard[] | null {
  const normalizedCode = provinceCode.trim();
  if (!normalizedCode) {
    return null;
  }
  return cachedWardsByProvince.get(normalizedCode) ?? null;
}

export function clearVnAdminUnitsCache(): void {
  cachedProvinces = null;
  inflightProvincesRequest = null;
  cachedWardsByProvince.clear();
  inflightWardsRequests.clear();
}
