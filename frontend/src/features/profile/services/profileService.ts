import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { ApiErrorResponse, ApiFieldError } from '../../../types/api';
import type {
  AddCandidateSkillRequest,
  AddCandidateSkillResponse,
  CandidateProfile,
  CandidateSkill,
  IndustryOccupationsGroup,
  CvConfirmResponse,
  CvConfirmSkillItem,
  CvExtractionResponse,
  ProfileEntry,
  ProfileEntryRequest,
  ProfileEntryType,
  SkillCatalogItem,
  UpdateCandidateProfileRequest,
  UpdateCandidateSkillRequest,
} from '../types/profile.types';

/**
 * Type guard for cancelled / aborted requests (Axios CanceledError or DOM AbortError).
 */
export function isRequestAbortedError(error: unknown): boolean {
  if (axios.isCancel(error)) {
    return true;
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  if (axios.isAxiosError(error) && error.code === 'ERR_CANCELED') {
    return true;
  }
  return false;
}

/**
 * Checks whether an error corresponds to HTTP 404 PROFILE_NOT_FOUND
 * (normal state for a new candidate who has not created a profile yet).
 */
export function isProfileNotFoundError(error: unknown): boolean {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status;
    const errorCode = error.response?.data?.error;
    return status === 404 && (!errorCode || errorCode === 'PROFILE_NOT_FOUND');
  }
  return false;
}

const PROFILE_FIELD_LABELS: Record<string, string> = {
  headline: 'Tiêu đề nghề nghiệp',
  yearsOfExperience: 'Số năm kinh nghiệm',
  expectedSalaryMin: 'Mức lương tối thiểu',
  expectedSalaryMax: 'Mức lương tối đa',
  salaryCurrency: 'Đơn vị tiền tệ',
  salaryPeriod: 'Kỳ lương',
  preferredLocation: 'Địa điểm làm việc ưu tiên',
  preferredProvinceCode: 'Tỉnh/thành phố ưu tiên',
  preferredWards: 'Phường/xã ưu tiên',
  workMode: 'Hình thức làm việc',
  targetIndustry: 'Ngành nghề mục tiêu',
  targetOccupationIds: 'Nghề mục tiêu',
  skillId: 'Kỹ năng',
  proficiencyLevel: 'Trình độ kỹ năng',
  yearsExperience: 'Số năm kinh nghiệm kỹ năng',
};

const VIETNAMESE_DIACRITIC_PATTERN =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function localizeValidationReason(reason: string): string | null {
  const sizeMatch = reason.match(/^size must be between (\d+) and (\d+)$/i);
  if (sizeMatch) {
    const [, min, max] = sizeMatch;
    return min === '0'
      ? `không được vượt quá ${max} ký tự`
      : `phải có từ ${min} đến ${max} ký tự`;
  }

  const digitsMatch = reason.match(
    /^numeric value out of bounds \(<(\d+) digits>\.<(\d+) digits> expected\)$/i
  );
  if (digitsMatch) {
    const [, intDigits, fracDigits] = digitsMatch;
    return `tối đa ${intDigits} chữ số nguyên và ${fracDigits} chữ số thập phân`;
  }

  const minMatch = reason.match(/^must be greater than or equal to (-?\d+(?:\.\d+)?)$/i);
  if (minMatch) {
    return `phải lớn hơn hoặc bằng ${minMatch[1]}`;
  }

  if (/^must match\b/i.test(reason)) {
    return 'giá trị không hợp lệ';
  }

  if (/^must not be (?:null|blank|empty)$/i.test(reason)) {
    return 'không được để trống';
  }

  return null;
}

function formatProfileFieldError(fieldError: ApiFieldError | null | undefined): string | null {
  const trimmedReason = typeof fieldError?.reason === 'string' ? fieldError.reason.trim() : '';
  if (!trimmedReason) {
    return null;
  }

  const fieldKey = typeof fieldError?.field === 'string' ? fieldError.field.trim().replace(/\[\d+\].*$/, '') : '';
  const fieldLabel = fieldKey ? PROFILE_FIELD_LABELS[fieldKey] : undefined;
  const localizedReason = localizeValidationReason(trimmedReason);

  if (localizedReason) {
    return fieldLabel ? `${fieldLabel}: ${localizedReason}` : localizedReason;
  }

  if (VIETNAMESE_DIACRITIC_PATTERN.test(trimmedReason)) {
    return trimmedReason;
  }

  if (fieldLabel) {
    return `${fieldLabel} không hợp lệ`;
  }

  return null;
}

/**
 * Extracts a user-friendly error message from Axios API errors.
 */
export function extractProfileErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const apiMessage = error.response?.data?.message;
    const trimmedApiMessage = typeof apiMessage === 'string' ? apiMessage.trim() : '';
    const formattedFieldError = error.response?.data?.errors
      ?.map((item) => formatProfileFieldError(item))
      .find((detail): detail is string => Boolean(detail));
    if (trimmedApiMessage.length > 0) {
      if (formattedFieldError) {
        return `${trimmedApiMessage} (${formattedFieldError})`;
      }
      return trimmedApiMessage;
    }
    if (!error.response) {
      return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền và thử lại.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export async function getCandidateProfile(
  signal?: AbortSignal
): Promise<CandidateProfile> {
  const response = await apiClient.get<CandidateProfile>('/profile', { signal });
  return response.data;
}

export async function updateCandidateProfile(
  payload: UpdateCandidateProfileRequest
): Promise<CandidateProfile> {
  const response = await apiClient.put<CandidateProfile>('/profile', payload);
  return response.data;
}

export async function getCandidateSkills(
  signal?: AbortSignal
): Promise<CandidateSkill[]> {
  const response = await apiClient.get<CandidateSkill[]>('/profile/skills', { signal });
  return response.data;
}

export async function addCandidateSkill(
  payload: AddCandidateSkillRequest
): Promise<AddCandidateSkillResponse> {
  const response = await apiClient.post<AddCandidateSkillResponse>('/profile/skills', payload);
  return response.data;
}

export async function updateCandidateSkill(
  skillId: number,
  payload: UpdateCandidateSkillRequest
): Promise<CandidateSkill> {
  const response = await apiClient.put<CandidateSkill>(
    `/profile/skills/${skillId}`,
    payload
  );
  return response.data;
}

export async function deleteCandidateSkill(skillId: number): Promise<void> {
  await apiClient.delete(`/profile/skills/${skillId}`);
}

export async function searchSkills(
  query: string,
  signal?: AbortSignal
): Promise<SkillCatalogItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await apiClient.get<SkillCatalogItem[]>('/skills', {
    params: { query: trimmed },
    signal,
  });
  return response.data;
}

export async function getOccupationIndustries(
  signal?: AbortSignal
): Promise<IndustryOccupationsGroup[]> {
  const response = await apiClient.get<IndustryOccupationsGroup[]>('/occupations/industries', {
    signal,
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function getProfileEntries(
  type?: ProfileEntryType,
  signal?: AbortSignal
): Promise<ProfileEntry[]> {
  const response = await apiClient.get<ProfileEntry[]>('/profile/entries', {
    params: type ? { type } : undefined,
    signal,
  });
  return response.data;
}

export async function createProfileEntry(payload: ProfileEntryRequest): Promise<ProfileEntry> {
  const response = await apiClient.post<ProfileEntry>('/profile/entries', payload);
  return response.data;
}

export async function updateProfileEntry(
  entryId: number,
  payload: ProfileEntryRequest
): Promise<ProfileEntry> {
  const response = await apiClient.put<ProfileEntry>(`/profile/entries/${entryId}`, payload);
  return response.data;
}

export async function deleteProfileEntry(entryId: number): Promise<void> {
  await apiClient.delete(`/profile/entries/${entryId}`);
}

export async function extractSkillsFromCvFile(file: File): Promise<CvExtractionResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<CvExtractionResponse>('/profile/cv-extract', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function extractSkillsFromCvText(text: string): Promise<CvExtractionResponse> {
  const response = await apiClient.post<CvExtractionResponse>('/profile/cv-extract/text', { text });
  return response.data;
}

export async function confirmExtractedSkills(
  skills: CvConfirmSkillItem[]
): Promise<CvConfirmResponse> {
  const response = await apiClient.post<CvConfirmResponse>('/profile/cv-extract/confirm', {
    skills,
  });
  return response.data;
}

export const profileService = {
  getCandidateProfile,
  updateCandidateProfile,
  getCandidateSkills,
  addCandidateSkill,
  updateCandidateSkill,
  deleteCandidateSkill,
  searchSkills,
  getOccupationIndustries,
  getProfileEntries,
  createProfileEntry,
  updateProfileEntry,
  deleteProfileEntry,
  extractSkillsFromCvFile,
  extractSkillsFromCvText,
  confirmExtractedSkills,
};
