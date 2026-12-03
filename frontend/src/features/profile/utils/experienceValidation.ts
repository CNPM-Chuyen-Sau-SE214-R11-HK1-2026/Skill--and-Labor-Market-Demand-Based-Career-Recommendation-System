/** NUMERIC(4,1), shared by ProfileRequest and skill requests in the real API. */
export const MAX_EXPERIENCE_YEARS = 999.9;

export function validateExperienceYears(value: number): string | null {
  if (!Number.isFinite(value) || value < 0) {
    return 'Số năm kinh nghiệm phải là số hữu hạn lớn hơn hoặc bằng 0.';
  }
  if (value > MAX_EXPERIENCE_YEARS) {
    return `Số năm kinh nghiệm tối đa là ${MAX_EXPERIENCE_YEARS} năm.`;
  }
  // Tolerate floating-point representation, but do not silently round user input.
  if (Math.abs(value * 10 - Math.round(value * 10)) > 1e-9) {
    return 'Số năm kinh nghiệm chỉ được có tối đa một chữ số thập phân.';
  }
  return null;
}
