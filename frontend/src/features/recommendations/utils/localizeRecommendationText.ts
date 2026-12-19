export const DEFAULT_NO_SKILLS_VI_MESSAGE =
  'Hệ thống cần ít nhất một kỹ năng trong hồ sơ cá nhân để đối sánh với danh mục nghề nghiệp và nhu cầu thị trường.';

const NO_SKILLS_EN_PREFIX = /^Please add at least one skill to your profile/i;

const EXPLANATION_EN_PATTERN =
  /^(\d+)\s+of\s+(\d+)\s+required skills matched;\s*demand and preference fit:\s*(\d+(?:\.\d+)?)\s+and\s+(\d+(?:\.\d+)?)\.?$/i;

const SKILL_GAP_NOTE_EN_PATTERN =
  /^Develop this (required|optional) skill \((CRITICAL|HIGH|MEDIUM|LOW) priority;\s*importance weight (\d+(?:\.\d+)?)\) to improve your match for this occupation\.?$/i;

const PRIORITY_VI_LABELS: Record<string, string> = {
  CRITICAL: 'rất cao',
  HIGH: 'cao',
  MEDIUM: 'trung bình',
  LOW: 'thấp',
};

/**
 * Localizes known English NO_SKILLS_DECLARED backend messages into Vietnamese.
 */
export function localizeNoSkillsMessage(message: string | null | undefined): string {
  const trimmed = message?.trim() ?? '';
  if (!trimmed || NO_SKILLS_EN_PREFIX.test(trimmed)) {
    return DEFAULT_NO_SKILLS_VI_MESSAGE;
  }
  return trimmed;
}

/**
 * Localizes the standard English recommendation explanation template into Vietnamese.
 */
export function localizeRecommendationExplanation(
  explanation: string | null | undefined
): string | null {
  const trimmed = explanation?.trim() ?? '';
  if (!trimmed) {
    return null;
  }

  const match = trimmed.match(EXPLANATION_EN_PATTERN);
  if (!match) {
    return trimmed;
  }

  const [, matchedCount, totalRequired, demandScore, preferenceScore] = match;
  return `Khớp ${matchedCount}/${totalRequired} kỹ năng bắt buộc; điểm nhu cầu thị trường ${demandScore} và mức khớp nguyện vọng ${preferenceScore}.`;
}

/**
 * Localizes the standard English skill-gap guidance note template into Vietnamese.
 */
export function localizeSkillGapNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? '';
  if (!trimmed) {
    return null;
  }

  const match = trimmed.match(SKILL_GAP_NOTE_EN_PATTERN);
  if (!match) {
    return trimmed;
  }

  const [, requirement, priority, weight] = match;
  const reqLabel = requirement.toLowerCase() === 'required' ? 'cốt lõi' : 'bổ trợ';
  const priorityLabel = PRIORITY_VI_LABELS[priority.toUpperCase()] ?? priority.toLowerCase();

  return `Hãy bổ sung kỹ năng ${reqLabel} này (mức ưu tiên ${priorityLabel}; trọng số ${weight}) để tăng độ phù hợp với nghề nghiệp này.`;
}
