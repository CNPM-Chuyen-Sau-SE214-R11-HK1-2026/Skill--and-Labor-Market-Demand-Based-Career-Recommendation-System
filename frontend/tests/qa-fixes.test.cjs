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

test('validateProfileFormValues accepts valid values and returns parsed payload', () => {
  const validResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    headline: '  Backend Software Engineer  ',
    preferredLocation: '  Hồ Chí Minh  ',
    targetIndustry: '  Công nghệ thông tin  ',
  });
  assert.deepEqual({ ...validResult.errors }, {});
  assert.deepEqual(
    { ...validResult.parsed },
    {
      headline: 'Backend Software Engineer',
      yearsOfExperience: 3,
      expectedSalaryMin: 20000000,
      expectedSalaryMax: 35000000,
      preferredLocation: 'Hồ Chí Minh',
      workMode: 'REMOTE',
      targetIndustry: 'Công nghệ thông tin',
      careerGoal: null,
      recommendationPriority: 'BALANCED',
    }
  );

  const blankResult = profileValidation.validateProfileFormValues({
    headline: '   ',
    yearsOfExperience: '',
    expectedSalaryMin: '',
    expectedSalaryMax: '',
    preferredLocation: '',
    workMode: 'HYBRID',
    targetIndustry: '',
  });
  assert.deepEqual({ ...blankResult.errors }, {});
  assert.deepEqual(
    { ...blankResult.parsed },
    {
      headline: null,
      yearsOfExperience: 0,
      expectedSalaryMin: null,
      expectedSalaryMax: null,
      preferredLocation: null,
      workMode: 'HYBRID',
      targetIndustry: null,
      careerGoal: null,
      recommendationPriority: 'BALANCED',
    }
  );
});

test('validateProfileFormValues rejects negative, non-numeric, malformed, excessive, and >2-decimal salary inputs', () => {
  const negativeResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '-1',
    expectedSalaryMin: '-100',
    expectedSalaryMax: '-200',
  });
  assert.equal(negativeResult.parsed, null);
  assert.equal(
    negativeResult.errors.yearsOfExperience,
    'Số năm kinh nghiệm phải là số hữu hạn lớn hơn hoặc bằng 0.'
  );
  assert.equal(
    negativeResult.errors.expectedSalaryMin,
    'Mức lương tối thiểu phải lớn hơn hoặc bằng 0.'
  );
  assert.equal(
    negativeResult.errors.expectedSalaryMax,
    'Mức lương tối đa phải lớn hơn hoặc bằng 0.'
  );

  const excessiveYearsResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    yearsOfExperience: '1000',
  });
  assert.equal(excessiveYearsResult.parsed, null);
  assert.match(excessiveYearsResult.errors.yearsOfExperience, /tối đa/i);

  const nonNumericResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: 'abc',
    expectedSalaryMax: 'xyz',
  });
  assert.equal(nonNumericResult.parsed, null);
  assert.equal(
    nonNumericResult.errors.expectedSalaryMin,
    'Mức lương tối thiểu phải là số hợp lệ, ví dụ 15000000 hoặc 15000000.50.'
  );
  assert.equal(
    nonNumericResult.errors.expectedSalaryMax,
    'Mức lương tối đa phải là số hợp lệ, ví dụ 15000000 hoặc 15000000.50.'
  );

  for (const malformedSalary of ['.5', '1.', '1e5', '1e-3', '+100']) {
    const malformedResult = profileValidation.validateProfileFormValues({
      ...BASE_VALID_PROFILE,
      expectedSalaryMin: malformedSalary,
      expectedSalaryMax: '35000000',
    });
    assert.equal(malformedResult.parsed, null);
    assert.equal(
      malformedResult.errors.expectedSalaryMin,
      'Mức lương tối thiểu phải là số hợp lệ, ví dụ 15000000 hoặc 15000000.50.'
    );
  }

  for (const invalidDecimal of ['15000000.123', '0.001']) {
    const decimalResult = profileValidation.validateProfileFormValues({
      ...BASE_VALID_PROFILE,
      expectedSalaryMin: invalidDecimal,
      expectedSalaryMax: '35000000',
    });
    assert.equal(decimalResult.parsed, null);
    assert.equal(
      decimalResult.errors.expectedSalaryMin,
      'Mức lương tối thiểu chỉ được có tối đa 2 chữ số thập phân.'
    );
  }

  const maxBoundaryResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '15000000.25',
    expectedSalaryMax: '9999999999.99',
  });
  assert.deepEqual({ ...maxBoundaryResult.errors }, {});
  assert.equal(maxBoundaryResult.parsed.expectedSalaryMin, 15000000.25);
  assert.equal(maxBoundaryResult.parsed.expectedSalaryMax, 9999999999.99);

  const overMaxResult = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '10000000000',
    expectedSalaryMax: '10000000000.01',
  });
  assert.equal(overMaxResult.parsed, null);
  assert.equal(
    overMaxResult.errors.expectedSalaryMin,
    'Mức lương tối thiểu vượt quá giới hạn cho phép.'
  );
  assert.equal(
    overMaxResult.errors.expectedSalaryMax,
    'Mức lương tối đa vượt quá giới hạn cho phép.'
  );
});

test('validateProfileFormValues checks salary min <= max and clears when fixed', () => {
  const invalidRange = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '50000000',
    expectedSalaryMax: '20000000',
  });
  assert.equal(invalidRange.parsed, null);
  assert.equal(invalidRange.errors.expectedSalaryMax, profileValidation.SALARY_RANGE_ERROR);

  const fixedRange = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    expectedSalaryMin: '20000000',
    expectedSalaryMax: '20000000',
  });
  assert.equal(fixedRange.errors.expectedSalaryMax, undefined);
  assert.equal(fixedRange.parsed.expectedSalaryMin, 20000000);
  assert.equal(fixedRange.parsed.expectedSalaryMax, 20000000);
});

test('validateProfileFormValues enforces backend max lengths on text fields', () => {
  const result = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    headline: 'a'.repeat(256),
    preferredLocation: 'b'.repeat(101),
    targetIndustry: 'c'.repeat(101),
  });
  assert.equal(result.parsed, null);
  assert.equal(result.errors.headline, 'Tiêu đề nghề nghiệp không được vượt quá 255 ký tự.');
  assert.equal(
    result.errors.preferredLocation,
    'Địa điểm làm việc ưu tiên không được vượt quá 100 ký tự.'
  );
  assert.equal(result.errors.targetIndustry, 'Ngành nghề mục tiêu không được vượt quá 100 ký tự.');
});

test('extractProfileErrorMessage localizes Bean Validation field errors without leaking raw English', () => {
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
    'Dữ liệu đầu vào không hợp lệ (Tiêu đề nghề nghiệp: không được vượt quá 255 ký tự)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [
              {
                field: 'expectedSalaryMin',
                reason: 'numeric value out of bounds (<10 digits>.<2 digits> expected)',
              },
            ],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (Mức lương tối thiểu: tối đa 10 chữ số nguyên và 2 chữ số thập phân)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [{ field: 'yearsOfExperience', reason: 'must be greater than or equal to 0' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (Số năm kinh nghiệm: phải lớn hơn hoặc bằng 0)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [{ field: 'workMode', reason: 'must match "REMOTE|HYBRID|ONSITE"' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (Hình thức làm việc: giá trị không hợp lệ)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [{ field: 'headline', reason: 'some unrecognized english error' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (Tiêu đề nghề nghiệp không hợp lệ)'
  );

  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [{ field: 'unknownField', reason: 'some unrecognized english error' }],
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
    localizeRecommendationText.localizeNoSkillsMessage(
      'Please add at least one skill to your profile before comparing occupations.'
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
