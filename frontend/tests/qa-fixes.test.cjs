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
const dashboardQuickActions = loadTsModule('src/pages/candidate/dashboardQuickActions.ts');
const profileService = loadTsModule('src/features/profile/services/profileService.ts', {
  axios: {
    __esModule: true,
    default: {
      isCancel: () => false,
      isAxiosError: (err) => Boolean(err && err.isAxiosError),
    },
  },
  '../../../api/client': { apiClient: {} },
});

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

test('validateProfileFormValues rejects negative, non-numeric, excessive, and >2-decimal salary inputs', () => {
  const negativeErrors = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '-1',
    expectedSalaryMin: '-100',
    expectedSalaryMax: '-200',
  });
  assert.equal(
    negativeErrors.yearsOfExperience,
    'Số năm kinh nghiệm phải là số hữu hạn lớn hơn hoặc bằng 0.'
  );
  assert.equal(negativeErrors.expectedSalaryMin, 'Mức lương tối thiểu phải lớn hơn hoặc bằng 0.');
  assert.equal(negativeErrors.expectedSalaryMax, 'Mức lương tối đa phải lớn hơn hoặc bằng 0.');

  const excessiveYears = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '1000',
  });
  assert.match(excessiveYears.yearsOfExperience, /tối đa/i);

  const nonNumericSalary = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: 'abc',
    expectedSalaryMax: 'xyz',
  });
  assert.equal(
    nonNumericSalary.expectedSalaryMin,
    'Mức lương tối thiểu phải lớn hơn hoặc bằng 0.'
  );
  assert.equal(
    nonNumericSalary.expectedSalaryMax,
    'Mức lương tối đa phải lớn hơn hoặc bằng 0.'
  );

  for (const invalidDecimal of ['15000000.123', '0.001', '1e-3', '1e5']) {
    const decimalErrors = profileValidation.validateProfileFormValues({
      ...BASE_VALID_PROFILE,
      expectedSalaryMin: invalidDecimal,
      expectedSalaryMax: '35000000',
    });
    assert.equal(
      decimalErrors.expectedSalaryMin,
      'Mức lương tối thiểu chỉ được có tối đa 2 chữ số thập phân.'
    );
  }

  assert.deepEqual(
    {
      ...profileValidation.validateProfileFormValues({
        ...BASE_VALID_PROFILE,
        expectedSalaryMin: '15000000.25',
        expectedSalaryMax: '9999999999.99',
      }),
    },
    {}
  );

  const overMaxSalary = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '10000000000',
    expectedSalaryMax: '10000000000.01',
  });
  assert.equal(
    overMaxSalary.expectedSalaryMin,
    'Mức lương tối thiểu vượt quá giới hạn cho phép.'
  );
  assert.equal(
    overMaxSalary.expectedSalaryMax,
    'Mức lương tối đa vượt quá giới hạn cho phép.'
  );
});

test('validateProfileFormValues checks salary min <= max and clears when fixed', () => {
  const invalidRange = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '50000000',
    expectedSalaryMax: '20000000',
  });
  assert.equal(invalidRange.expectedSalaryMax, profileValidation.SALARY_RANGE_ERROR);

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

test('extractProfileErrorMessage trims apiMessage and appends first field error reason when present', () => {
  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: '  Dữ liệu đầu vào không hợp lệ  ',
            errors: [{ field: 'headline', reason: '  size must be between 0 and 255  ' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (size must be between 0 and 255)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: '  Dữ liệu đầu vào không hợp lệ  ',
            errors: [{ field: 'headline', reason: '   ' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: undefined,
      },
      'Fallback'
    ),
    'Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền và thử lại.'
  );

  assert.equal(profileService.extractProfileErrorMessage(null, 'Fallback'), 'Fallback');
});

test('getDashboardQuickActions returns role-appropriate links without candidate-only routes for ROLE_ADMIN', () => {
  const adminLinks = Array.from(
    dashboardQuickActions.getDashboardQuickActions('ROLE_ADMIN'),
    (item) => item.to
  );
  assert.deepEqual(adminLinks, [
    '/admin',
    '/admin/users',
    '/admin/taxonomy',
    '/admin/lmi',
    '/occupations',
  ]);

  const candidateLinks = Array.from(
    dashboardQuickActions.getDashboardQuickActions('ROLE_CANDIDATE'),
    (item) => item.to
  );
  assert.deepEqual(candidateLinks, [
    '/profile',
    '/recommendations',
    '/occupations',
    '/profile/saved',
    '/recommendations/history',
  ]);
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
