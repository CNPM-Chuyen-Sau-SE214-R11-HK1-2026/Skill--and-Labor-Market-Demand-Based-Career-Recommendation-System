const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadTsModule(relativePath, mocks = {}) {
  const fullPath = path.join(__dirname, '..', relativePath);
  const source = readFileSync(fullPath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;

  const exported = {};
  const moduleObj = { exports: exported };
  vm.runInNewContext(compiled, {
    module: moduleObj,
    exports: exported,
    require: (specifier) => {
      if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
        return mocks[specifier];
      }
      throw new Error(`Unexpected import "${specifier}" from ${relativePath}`);
    },
  });
  return moduleObj.exports;
}

const experienceValidation = loadTsModule('src/features/profile/utils/experienceValidation.ts');
const profileValidation = loadTsModule('src/features/profile/utils/profileValidation.ts', {
  './experienceValidation': experienceValidation,
});
const localizeRecommendationText = loadTsModule(
  'src/features/recommendations/utils/localizeRecommendationText.ts'
);

const BASE_VALID_PROFILE = {
  headline: 'Backend Software Engineer',
  yearsOfExperience: '3',
  expectedSalaryMin: '20000000',
  expectedSalaryMax: '35000000',
  preferredLocation: 'Hồ Chí Minh',
  workMode: 'REMOTE',
  targetIndustry: 'Công nghệ thông tin',
};

test('validateProfileFormValues accepts valid values and blank optional fields', () => {
  assert.deepEqual(
    { ...profileValidation.validateProfileFormValues(BASE_VALID_PROFILE) },
    {}
  );
  assert.deepEqual(
    {
      ...profileValidation.validateProfileFormValues({
        headline: '   ',
        yearsOfExperience: '',
        expectedSalaryMin: '',
        expectedSalaryMax: '',
        preferredLocation: '',
        workMode: 'HYBRID',
        targetIndustry: '',
      }),
    },
    {}
  );
});

test('validateProfileFormValues rejects negative and excessive numeric inputs', () => {
  const errors = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '-1',
    expectedSalaryMin: '-100',
    expectedSalaryMax: '20000000',
  });
  assert.equal(
    errors.yearsOfExperience,
    'Số năm kinh nghiệm phải là số hữu hạn lớn hơn hoặc bằng 0.'
  );
  assert.equal(errors.expectedSalaryMin, 'Mức lương tối thiểu phải lớn hơn hoặc bằng 0.');

  const excessiveYears = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '1000',
  });
  assert.match(excessiveYears.yearsOfExperience, /tối đa/i);
});

test('validateProfileFormValues checks salary min <= max and clears when fixed', () => {
  const invalidRange = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '50000000',
    expectedSalaryMax: '20000000',
  });
  assert.equal(
    invalidRange.expectedSalaryMax,
    'Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.'
  );

  const fixedRange = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '20000000',
    expectedSalaryMax: '20000000',
  });
  assert.equal(fixedRange.expectedSalaryMax, undefined);
});

test('validateProfileFormValues enforces backend max lengths on text fields', () => {
  const errors = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    headline: 'a'.repeat(256),
    preferredLocation: 'b'.repeat(101),
    targetIndustry: 'c'.repeat(101),
  });
  assert.equal(errors.headline, 'Tiêu đề nghề nghiệp không được vượt quá 255 ký tự.');
  assert.equal(
    errors.preferredLocation,
    'Địa điểm làm việc ưu tiên không được vượt quá 100 ký tự.'
  );
  assert.equal(errors.targetIndustry, 'Ngành nghề mục tiêu không được vượt quá 100 ký tự.');
});

test('localizeNoSkillsMessage translates English backend error and preserves custom Vietnamese text', () => {
  assert.equal(
    localizeRecommendationText.localizeNoSkillsMessage(
      'Please add at least one skill to your profile before requesting recommendations.'
    ),
    localizeRecommendationText.DEFAULT_NO_SKILLS_VI_MESSAGE
  );
  assert.equal(
    localizeRecommendationText.localizeNoSkillsMessage(null),
    localizeRecommendationText.DEFAULT_NO_SKILLS_VI_MESSAGE
  );
  assert.equal(
    localizeRecommendationText.localizeNoSkillsMessage('Thông báo tiếng Việt tùy chỉnh.'),
    'Thông báo tiếng Việt tùy chỉnh.'
  );
});

test('localizeRecommendationExplanation translates standard English summary cleanly', () => {
  assert.equal(
    localizeRecommendationText.localizeRecommendationExplanation(
      '2 of 4 required skills matched; demand and preference fit: 92.5 and 100.0.'
    ),
    'Khớp 2/4 kỹ năng bắt buộc; điểm nhu cầu thị trường 92.5 và mức khớp nguyện vọng 100.0.'
  );
  assert.equal(localizeRecommendationText.localizeRecommendationExplanation(''), null);
  assert.equal(
    localizeRecommendationText.localizeRecommendationExplanation('Giải thích tùy chỉnh'),
    'Giải thích tùy chỉnh'
  );
});

test('localizeSkillGapNote translates required/optional English guidance notes cleanly', () => {
  assert.equal(
    localizeRecommendationText.localizeSkillGapNote(
      'Develop this required skill (CRITICAL priority; importance weight 0.90) to improve your match for this occupation.'
    ),
    'Hãy bổ sung kỹ năng cốt lõi này (mức ưu tiên rất cao; trọng số 0.90) để tăng độ phù hợp với nghề nghiệp này.'
  );
  assert.equal(
    localizeRecommendationText.localizeSkillGapNote(
      'Develop this optional skill (MEDIUM priority; importance weight 0.40) to improve your match for this occupation.'
    ),
    'Hãy bổ sung kỹ năng bổ trợ này (mức ưu tiên trung bình; trọng số 0.40) để tăng độ phù hợp với nghề nghiệp này.'
  );
  assert.equal(localizeRecommendationText.localizeSkillGapNote(undefined), null);
});
