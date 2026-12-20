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
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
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
const roleRouting = loadTsModule('src/routes/roleRouting.ts');
const labels = loadTsModule('src/utils/labels.ts');
const sidebarPinStorage = loadTsModule('src/layouts/sidebarPinStorage.ts');
const taxonomyWheel = loadTsModule('src/pages/home/taxonomyWheel.ts');
const comparisonSelection = loadTsModule(
  'src/features/recommendations/components/ComparisonSelection.tsx',
  {
    react: { createContext: () => ({}), useContext: () => null, useState: () => [[], () => {}] },
    'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
    'react-router-dom': { Link: () => null, useLocation: () => ({ pathname: '/' }) },
  }
);
const profileCombobox = loadTsModule('src/features/profile/components/ProfileCombobox.tsx', {
  react: {
    __esModule: true,
    default: {},
    useEffect: () => {},
    useId: () => 'test-id',
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    useState: (v) => [v, () => {}],
  },
  'react/jsx-runtime': { jsx: () => null, jsxs: () => null, Fragment: 'fragment' },
  '../utils/profileValidation': profileValidation,
  './ProfileCombobox.module.css': { __esModule: true, default: {} },
});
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
    JSON.parse(JSON.stringify(validResult.parsed)),
    {
      headline: 'Backend Software Engineer',
      yearsOfExperience: 3,
      expectedSalaryMin: 20000000,
      expectedSalaryMax: 35000000,
      salaryCurrency: 'VND',
      salaryPeriod: 'MONTH',
      preferredLocation: 'Hồ Chí Minh',
      preferredProvinceCode: null,
      preferredWards: [],
      workMode: 'REMOTE',
      targetIndustry: 'Công nghệ thông tin',
      targetOccupationIds: [],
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
    JSON.parse(JSON.stringify(blankResult.parsed)),
    {
      headline: null,
      yearsOfExperience: 0,
      expectedSalaryMin: null,
      expectedSalaryMax: null,
      salaryCurrency: 'VND',
      salaryPeriod: 'MONTH',
      preferredLocation: null,
      preferredProvinceCode: null,
      preferredWards: [],
      workMode: 'HYBRID',
      targetIndustry: null,
      targetOccupationIds: [],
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
    'Khớp 2/4 kỹ năng bắt buộc; điểm nhu cầu thị trường 92,5 và mức khớp nguyện vọng 100.'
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
    'Hãy bổ sung kỹ năng cốt lõi này (mức ưu tiên rất cao; mức liên quan cao) để tăng độ phù hợp với nghề nghiệp này.'
  );
  assert.equal(
    localizeRecommendationText.localizeSkillGapNote(
      'Develop this optional skill (MEDIUM priority; importance weight 0.40) to improve your match for this occupation.'
    ),
    'Hãy bổ sung kỹ năng bổ trợ này (mức ưu tiên trung bình; mức liên quan thấp) để tăng độ phù hợp với nghề nghiệp này.'
  );
  assert.equal(localizeRecommendationText.localizeSkillGapNote(undefined), null);
});

test('roleRouting resolves role homes and validates post-login redirect targets', () => {
  assert.equal(roleRouting.homePathForRole('ROLE_ADMIN'), '/admin');
  assert.equal(roleRouting.homePathForRole('ROLE_CANDIDATE'), '/dashboard');
  assert.equal(roleRouting.homePathForRole(null), '/dashboard');

  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_CANDIDATE', {
      from: { pathname: '/occupations/12', search: '?tab=lmi', hash: '#skills' },
    }),
    '/occupations/12?tab=lmi#skills'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_CANDIDATE', {
      from: { pathname: '/recommendations' },
    }),
    '/recommendations'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_CANDIDATE', {
      from: { pathname: '/admin/users' },
    }),
    '/dashboard'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_ADMIN', {
      from: { pathname: '/admin/lmi', search: '?page=1' },
    }),
    '/admin/lmi?page=1'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_ADMIN', {
      from: { pathname: '/dashboard' },
    }),
    '/admin'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_ADMIN', {
      from: { pathname: '/profile' },
    }),
    '/admin'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_ADMIN', {
      from: { pathname: '/occupations/12' },
    }),
    '/occupations/12'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_CANDIDATE', {
      from: { pathname: '/login' },
    }),
    '/dashboard'
  );
  assert.equal(
    roleRouting.resolvePostLoginPath('ROLE_CANDIDATE', {
      from: { pathname: '//evil.example/phish' },
    }),
    '/dashboard'
  );
});

test('formatRoleLabel localizes raw role codes to Vietnamese', () => {
  assert.equal(labels.formatRoleLabel('ROLE_CANDIDATE'), 'Ứng viên');
  assert.equal(labels.formatRoleLabel('ROLE_ADMIN'), 'Quản trị viên');
  assert.equal(labels.formatRoleLabel(undefined), 'Chưa xác định');
  assert.equal(labels.formatRoleLabel('ROLE_UNKNOWN'), 'Chưa xác định');
});

test('resolveComparisonIds falls back to context when URL omits ids and prioritizes URL when present', () => {
  const parseId = (v) => (/^\d+$/.test(v.trim()) && Number(v.trim()) > 0 ? Number(v.trim()) : null);

  const fromContext = comparisonSelection.resolveComparisonIds(null, [3, 7], parseId, 4, true);
  assert.deepEqual(Array.from(fromContext.ids), [3, 7]);
  assert.equal(fromContext.source, 'context');

  const fromUrl = comparisonSelection.resolveComparisonIds('10,20,10,abc', [3, 7], parseId, 4, true);
  assert.deepEqual(Array.from(fromUrl.ids), [10, 20]);
  assert.equal(fromUrl.source, 'url');

  const backToEmpty = comparisonSelection.resolveComparisonIds(null, [3, 7], parseId, 4, false);
  assert.deepEqual(Array.from(backToEmpty.ids), []);
  assert.equal(backToEmpty.source, 'empty');
});

test('sidebarPinStorage reads default pinned state and persists pin toggles safely', () => {
  assert.equal(sidebarPinStorage.SIDEBAR_PINNED_STORAGE_KEY, 'careerrec-sidebar-pinned');

  const backing = new Map();
  const mockStorage = {
    getItem: (key) => (backing.has(key) ? backing.get(key) : null),
    setItem: (key, value) => backing.set(key, String(value)),
  };

  assert.equal(sidebarPinStorage.readSidebarPinned(mockStorage), true);

  sidebarPinStorage.writeSidebarPinned(false, mockStorage);
  assert.equal(backing.get('careerrec-sidebar-pinned'), 'false');
  assert.equal(sidebarPinStorage.readSidebarPinned(mockStorage), false);

  sidebarPinStorage.writeSidebarPinned(true, mockStorage);
  assert.equal(backing.get('careerrec-sidebar-pinned'), 'true');
  assert.equal(sidebarPinStorage.readSidebarPinned(mockStorage), true);

  backing.set('careerrec-sidebar-pinned', 'unexpected');
  assert.equal(sidebarPinStorage.readSidebarPinned(mockStorage), true);

  const brokenStorage = {
    getItem: () => {
      throw new Error('storage blocked');
    },
    setItem: () => {
      throw new Error('storage blocked');
    },
  };
  assert.equal(sidebarPinStorage.readSidebarPinned(brokenStorage), true);
  assert.doesNotThrow(() => sidebarPinStorage.writeSidebarPinned(false, brokenStorage));
  assert.equal(sidebarPinStorage.readSidebarPinned(null), true);
});

test('taxonomyWheel starts empty, steps with auto-fill, and preserves filter query while cycling', () => {
  const rows = [
    { id: 1, label: 'Công nghệ thông tin', sub: 'Nhóm nghề nghiệp' },
    { id: 2, label: 'Kỹ thuật phần mềm', sub: 'Nhóm nghề nghiệp' },
    { id: 3, label: 'Khoa học dữ liệu', sub: 'Nhóm nghề nghiệp' },
    { id: 4, label: 'Thiết kế sản phẩm', sub: 'Nhóm nghề nghiệp' },
  ];

  // Initial state keeps input empty so placeholder is visible
  assert.equal(taxonomyWheel.INITIAL_TAXONOMY_WHEEL_STATE.inputValue, '');
  assert.equal(taxonomyWheel.INITIAL_TAXONOMY_WHEEL_STATE.filterQuery, '');
  assert.equal(taxonomyWheel.INITIAL_TAXONOMY_WHEEL_STATE.activeIndex, 0);

  // Pressing down selects next item and auto-fills input without locking filterQuery
  let state = taxonomyWheel.stepTaxonomyWheel(taxonomyWheel.INITIAL_TAXONOMY_WHEEL_STATE, rows, 1);
  assert.equal(state.activeIndex, 1);
  assert.equal(state.inputValue, 'Kỹ thuật phần mềm');
  assert.equal(state.filterQuery, '');

  // Pressing down again continues through the full list instead of getting stuck on 1 item
  state = taxonomyWheel.stepTaxonomyWheel(state, rows, 1);
  assert.equal(state.activeIndex, 2);
  assert.equal(state.inputValue, 'Khoa học dữ liệu');

  // Pressing up wraps around cleanly
  state = taxonomyWheel.stepTaxonomyWheel(taxonomyWheel.INITIAL_TAXONOMY_WHEEL_STATE, rows, -1);
  assert.equal(state.activeIndex, 3);
  assert.equal(state.inputValue, 'Thiết kế sản phẩm');

  // Typing a Vietnamese query without diacritics filters rows and keeps cycling inside filtered matches
  const filteredRowsInput = [
    { id: 10, label: 'Lập trình Backend', sub: 'Công nghệ' },
    { id: 11, label: 'Lập trình Frontend', sub: 'Công nghệ' },
    { id: 12, label: 'Phân tích dữ liệu', sub: 'Dữ liệu' },
  ];
  state = taxonomyWheel.updateTaxonomyWheelInput(
    taxonomyWheel.switchTaxonomyWheelMode('occupations'),
    filteredRowsInput,
    'lap trinh'
  );
  assert.equal(state.inputValue, 'lap trinh');
  assert.equal(state.filterQuery, 'lap trinh');
  assert.equal(taxonomyWheel.filterWheelRows(filteredRowsInput, state.filterQuery).length, 2);

  // Stepping inside filtered results updates inputValue to matched item while keeping filterQuery='lap trinh'
  state = taxonomyWheel.stepTaxonomyWheel(state, filteredRowsInput, 1);
  assert.equal(state.activeIndex, 1);
  assert.equal(state.inputValue, 'Lập trình Frontend');
  assert.equal(state.filterQuery, 'lap trinh');

  state = taxonomyWheel.stepTaxonomyWheel(state, filteredRowsInput, 1);
  assert.equal(state.activeIndex, 0);
  assert.equal(state.inputValue, 'Lập trình Backend');

  // Selecting an index directly also fills inputValue
  state = taxonomyWheel.selectTaxonomyWheelIndex(state, filteredRowsInput, 1);
  assert.equal(state.activeIndex, 1);
  assert.equal(state.inputValue, 'Lập trình Frontend');

  // Clearing input restores full list
  state = taxonomyWheel.updateTaxonomyWheelInput(state, filteredRowsInput, '');
  assert.equal(state.inputValue, '');
  assert.equal(state.filterQuery, '');
  assert.equal(taxonomyWheel.filterWheelRows(filteredRowsInput, state.filterQuery).length, 3);

  // Switching mode resets input, filter, and index
  const resetState = taxonomyWheel.switchTaxonomyWheelMode('groups');
  assert.deepEqual(
    { ...resetState },
    { mode: 'groups', activeIndex: 0, inputValue: '', filterQuery: '' }
  );

  // Display indices avoid duplicates for 0, 1, 2 items
  assert.deepEqual(Array.from(taxonomyWheel.getWheelDisplayIndices(0, 0)), []);
  assert.deepEqual(
    Array.from(taxonomyWheel.getWheelDisplayIndices(0, 1), (x) => ({ ...x })),
    [{ index: 0, isSelected: true }]
  );
  assert.deepEqual(
    Array.from(taxonomyWheel.getWheelDisplayIndices(0, 2), (x) => ({ ...x })),
    [
      { index: 0, isSelected: true },
      { index: 1, isSelected: false },
    ]
  );

  // Target paths match groups vs occupations modes
  assert.equal(
    taxonomyWheel.resolveTaxonomyWheelTargetPath('groups', rows[0]),
    '/occupations?groupId=1'
  );
  assert.equal(
    taxonomyWheel.resolveTaxonomyWheelTargetPath('occupations', filteredRowsInput[1]),
    '/occupations/11'
  );
  assert.equal(taxonomyWheel.resolveTaxonomyWheelTargetPath('groups', undefined), '/occupations');
});

test('areNormalizedProfileFormsEqual compares trimmed strings, numeric values, and order-independent sets', () => {
  const initial = {
    headline: 'Backend Software Engineer',
    yearsOfExperience: '3',
    expectedSalaryMin: '20000000',
    expectedSalaryMax: '35000000',
    salaryCurrency: 'VND',
    salaryPeriod: 'MONTH',
    preferredLocation: 'Thành phố Hồ Chí Minh',
    preferredProvinceCode: '79',
    preferredWards: [
      { code: '26734', name: 'Phường Tân Định' },
      { code: '27001', name: 'Phường Bến Nghé' },
    ],
    workMode: 'HYBRID',
    targetIndustry: 'Công nghệ Thông tin',
    targetOccupationIds: [1, 3, 5],
  };

  // Whitespace, equivalent numeric representations, and reversed array orders are NOT dirty
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(initial, {
      ...initial,
      headline: '  Backend Software Engineer  ',
      yearsOfExperience: '3.0',
      expectedSalaryMin: '20000000.00',
      expectedSalaryMax: ' 35000000 ',
      preferredLocation: ' Thành phố Hồ Chí Minh ',
      preferredProvinceCode: ' 79 ',
      preferredWards: [
        { code: '27001', name: 'Phường Bến Nghé' },
        { code: '26734', name: 'Phường Tân Định' },
      ],
      targetIndustry: '  Công nghệ Thông tin ',
      targetOccupationIds: [5, 1, 3],
    }),
    true
  );

  // Empty yearsOfExperience equals '0'
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(
      { ...initial, yearsOfExperience: '0' },
      { ...initial, yearsOfExperience: '' }
    ),
    true
  );

  // Changing currency, period, ward set, occupation set, or entering invalid text IS dirty
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(initial, {
      ...initial,
      salaryCurrency: 'USD',
    }),
    false
  );
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(initial, {
      ...initial,
      salaryPeriod: 'YEAR',
    }),
    false
  );
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(initial, {
      ...initial,
      preferredWards: [{ code: '26734', name: 'Phường Tân Định' }],
    }),
    false
  );
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(initial, {
      ...initial,
      targetOccupationIds: [1, 3],
    }),
    false
  );
  assert.equal(
    profileValidation.areNormalizedProfileFormsEqual(
      { ...initial, expectedSalaryMin: '' },
      { ...initial, expectedSalaryMin: 'abc' }
    ),
    false
  );
});

test('salary formatting, parsing, stepping, and experience preset resolution follow 5B rules', () => {
  // VND formatting (vi-VN dots) and USD formatting (en-US commas)
  assert.equal(profileValidation.formatSalaryDisplay('15000000', 'VND'), '15.000.000');
  assert.equal(profileValidation.formatSalaryDisplay('1500', 'USD'), '1,500');
  assert.equal(profileValidation.formatSalaryDisplay('1500.50', 'USD'), '1,500.50');
  assert.equal(profileValidation.parseSalaryDisplay('15.000.000', 'VND'), '15000000');
  assert.equal(profileValidation.parseSalaryDisplay('1,500.50', 'USD'), '1500.50');

  // Step sizes: VND month = 500k, VND year = 5M, USD = 100
  assert.equal(profileValidation.getSalaryStep('VND', 'MONTH'), 500000);
  assert.equal(profileValidation.getSalaryStep('VND', 'YEAR'), 5000000);
  assert.equal(profileValidation.getSalaryStep('USD', 'MONTH'), 100);
  assert.equal(profileValidation.getSalaryStep('USD', 'YEAR'), 100);

  assert.equal(profileValidation.stepSalaryValue('', 1, 'VND', 'MONTH'), '500000');
  assert.equal(profileValidation.stepSalaryValue('15000000', 1, 'VND', 'YEAR'), '20000000');
  assert.equal(profileValidation.stepSalaryValue('1500', -1, 'USD', 'MONTH'), '1400');
  assert.equal(profileValidation.stepSalaryValue('50', -1, 'USD', 'MONTH'), '0');

  // Experience presets & legacy fractional preservation
  assert.deepEqual({ ...profileValidation.resolveExperienceSelection('0') }, { preset: '0', isLegacyFractional: false });
  assert.deepEqual({ ...profileValidation.resolveExperienceSelection('0.5') }, { preset: '0.5', isLegacyFractional: false });
  assert.deepEqual({ ...profileValidation.resolveExperienceSelection('5') }, { preset: '5', isLegacyFractional: false });
  assert.deepEqual({ ...profileValidation.resolveExperienceSelection('8') }, { preset: 'CUSTOM', isLegacyFractional: false });
  assert.deepEqual({ ...profileValidation.resolveExperienceSelection('2.5') }, { preset: 'CUSTOM', isLegacyFractional: true });

  // Custom experience validation requires integer >= 6 unless preserved legacy fractional
  const invalidCustom = profileValidation.validateProfileFormValues(
    { ...BASE_VALID_PROFILE, yearsOfExperience: '4' },
    { requireCustomExperienceInteger: true }
  );
  assert.equal(invalidCustom.parsed, null);
  assert.match(invalidCustom.errors.yearsOfExperience, /từ 6 trở lên/i);

  const preservedLegacy = profileValidation.validateProfileFormValues(
    { ...BASE_VALID_PROFILE, yearsOfExperience: '2.5' },
    { requireCustomExperienceInteger: true, preservedLegacyYears: '2.5' }
  );
  assert.equal(preservedLegacy.errors.yearsOfExperience, undefined);
  assert.equal(preservedLegacy.parsed.yearsOfExperience, 2.5);

  // Wards without province and >10 occupations rejected
  const orphanedWards = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    preferredProvinceCode: '',
    preferredWards: [{ code: '00004', name: 'Phường Ba Đình' }],
  });
  assert.equal(orphanedWards.parsed, null);
  assert.match(orphanedWards.errors.preferredWards, /tỉnh\/thành phố/i);

  const tooManyOccs = profileValidation.validateProfileFormValues({
    ...BASE_VALID_PROFILE,
    targetOccupationIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  });
  assert.equal(tooManyOccs.parsed, null);
  assert.match(tooManyOccs.errors.targetOccupationIds, /tối đa 10/i);
});

test('extractProfileErrorMessage preserves Vietnamese Bean Validation reasons directly', () => {
  assert.equal(
    profileService.extractProfileErrorMessage(
      {
        isAxiosError: true,
        response: {
          data: {
            message: 'Dữ liệu đầu vào không hợp lệ',
            errors: [{ field: 'salaryCurrency', reason: 'Đơn vị tiền tệ phải là VND hoặc USD.' }],
          },
        },
      },
      'Fallback'
    ),
    'Dữ liệu đầu vào không hợp lệ (Đơn vị tiền tệ phải là VND hoặc USD.)'
  );
});

test('convertSalaryAmount converts purely by factor 12 rounded to 2 decimals, independent of step', () => {
  // VND MONTH -> YEAR
  assert.equal(profileValidation.convertSalaryAmount(20500000, 'MONTH', 'YEAR'), 246000000);
  // VND YEAR -> MONTH (not divisible by 12, NOT rounded to 500,000 step!)
  assert.equal(profileValidation.convertSalaryAmount(100000000, 'YEAR', 'MONTH'), 8333333.33);
  assert.equal(profileValidation.convertSalaryAmount(250000000, 'YEAR', 'MONTH'), 20833333.33);
  // USD YEAR -> MONTH (NOT rounded to 100 USD step!)
  assert.equal(profileValidation.convertSalaryAmount(20000, 'YEAR', 'MONTH'), 1666.67);
  assert.equal(profileValidation.convertSalaryAmount(1234.56, 'MONTH', 'YEAR'), 14814.72);
  assert.equal(profileValidation.convertSalaryAmount(1234.56, 'YEAR', 'MONTH'), 102.88);
  // Zero and same-period no-op
  assert.equal(profileValidation.convertSalaryAmount(0, 'MONTH', 'YEAR'), 0);
  assert.equal(profileValidation.convertSalaryAmount(0, 'YEAR', 'MONTH'), 0);
  assert.equal(profileValidation.convertSalaryAmount(1234.56, 'MONTH', 'MONTH'), 1234.56);
  // Caps at MAX_SALARY_AMOUNT
  assert.equal(profileValidation.convertSalaryAmount(900000000, 'MONTH', 'YEAR'), 9999999999.99);
});

test('salary period conversion round-trips without drift via origin value tracking', () => {
  const cases = [
    { label: '20.500.000 VND', raw: '20500000' },
    { label: '100.000.000 VND/year (indivisible by 12)', raw: '100000000' },
    { label: '$1,234.56', raw: '1234.56' },
    { label: '$0', raw: '0' },
  ];

  for (const { label, raw } of cases) {
    // MONTH -> YEAR -> MONTH
    const monthOrigins = profileValidation.createSalaryOriginState(raw, '', 'MONTH');
    const toYear = profileValidation.convertSalaryForPeriodChange(
      raw,
      '',
      'MONTH',
      'YEAR',
      monthOrigins
    );
    assert.equal(toYear.converted, true, `${label}: MONTH->YEAR should convert`);
    const backToMonth = profileValidation.convertSalaryForPeriodChange(
      toYear.expectedSalaryMin,
      '',
      'YEAR',
      'MONTH',
      monthOrigins
    );
    assert.equal(
      backToMonth.expectedSalaryMin,
      raw,
      `${label}: MONTH->YEAR->MONTH must return exact original value`
    );

    // YEAR -> MONTH -> YEAR
    const yearOrigins = profileValidation.createSalaryOriginState(raw, '', 'YEAR');
    const toMonth = profileValidation.convertSalaryForPeriodChange(
      raw,
      '',
      'YEAR',
      'MONTH',
      yearOrigins
    );
    assert.equal(toMonth.converted, true, `${label}: YEAR->MONTH should convert`);
    const backToYear = profileValidation.convertSalaryForPeriodChange(
      toMonth.expectedSalaryMin,
      '',
      'MONTH',
      'YEAR',
      yearOrigins
    );
    assert.equal(
      backToYear.expectedSalaryMin,
      raw,
      `${label}: YEAR->MONTH->YEAR must return exact original value`
    );
  }

  // Verify 100,000,000 VND/year -> month displays 8333333.33 and returns exact 100000000 on toggle back
  const origins100M = profileValidation.createSalaryOriginState('100000000', '250000000', 'YEAR');
  const toMonth100M = profileValidation.convertSalaryForPeriodChange(
    '100000000',
    '250000000',
    'YEAR',
    'MONTH',
    origins100M
  );
  assert.equal(toMonth100M.expectedSalaryMin, '8333333.33');
  assert.equal(toMonth100M.expectedSalaryMax, '20833333.33');
  const backToYear100M = profileValidation.convertSalaryForPeriodChange(
    toMonth100M.expectedSalaryMin,
    toMonth100M.expectedSalaryMax,
    'MONTH',
    'YEAR',
    origins100M
  );
  assert.equal(backToYear100M.expectedSalaryMin, '100000000');
  assert.equal(backToYear100M.expectedSalaryMax, '250000000');

  // Empty fields stay empty with converted=false
  assert.deepEqual(
    {
      ...profileValidation.convertSalaryForPeriodChange('', '', 'MONTH', 'YEAR'),
    },
    {
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      converted: false,
    }
  );

  // Same period is a no-op
  assert.deepEqual(
    {
      ...profileValidation.convertSalaryForPeriodChange('20500000', '30000000', 'MONTH', 'MONTH'),
    },
    {
      expectedSalaryMin: '20500000',
      expectedSalaryMax: '30000000',
      converted: false,
    }
  );
});

test('formatSalaryDisplay hides zero fraction for VND and limits decimals to 2 digits for VND and USD', () => {
  assert.equal(profileValidation.formatSalaryDisplay('20500000', 'VND'), '20.500.000');
  assert.equal(profileValidation.formatSalaryDisplay('20500000.00', 'VND'), '20.500.000');
  assert.equal(profileValidation.formatSalaryDisplay('20500000.0', 'VND'), '20.500.000');
  assert.equal(profileValidation.formatSalaryDisplay('0.00', 'VND'), '0');
  assert.equal(profileValidation.formatSalaryDisplay('8333333.33', 'VND'), '8.333.333,33');
  assert.equal(profileValidation.formatSalaryDisplay('8333333.3399', 'VND'), '8.333.333,33');
  assert.equal(profileValidation.formatSalaryDisplay('1234.56', 'USD'), '1,234.56');
  assert.equal(profileValidation.formatSalaryDisplay('1234.567', 'USD'), '1,234.56');
  assert.equal(profileValidation.formatSalaryDisplay('0', 'USD'), '0');
});

test('resetSalaryForCurrencyChange clears salary values only when switching currency with values present', () => {
  assert.deepEqual(
    {
      ...profileValidation.resetSalaryForCurrencyChange('20500000', '30000000', 'VND', 'USD'),
    },
    {
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      cleared: true,
    }
  );

  assert.deepEqual(
    {
      ...profileValidation.resetSalaryForCurrencyChange('', '2500', 'USD', 'VND'),
    },
    {
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      cleared: true,
    }
  );

  assert.deepEqual(
    {
      ...profileValidation.resetSalaryForCurrencyChange('', '', 'VND', 'USD'),
    },
    {
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      cleared: false,
    }
  );

  assert.deepEqual(
    {
      ...profileValidation.resetSalaryForCurrencyChange('20500000', '', 'VND', 'VND'),
    },
    {
      expectedSalaryMin: '20500000',
      expectedSalaryMax: '',
      cleared: false,
    }
  );
});

test('resolveComboboxActiveIndex highlights selected option or falls back to first item', () => {
  const options = [
    { value: '01', label: 'Thành phố Hà Nội' },
    { value: '48', label: 'Thành phố Đà Nẵng' },
    { value: '79', label: 'Thành phố Hồ Chí Minh' },
  ];

  // Empty list -> -1
  assert.equal(profileCombobox.resolveComboboxActiveIndex([], ''), -1);
  assert.equal(profileCombobox.resolveComboboxActiveIndex([], new Set(['79'])), -1);

  // Single-select: nothing selected -> 0; selected present -> its index; selected filtered out -> 0
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, ''), 0);
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, '79'), 2);
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, '99'), 0);

  // Multi-select: nothing selected -> 0; selected present -> first selected index; filtered out -> 0
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, new Set()), 0);
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, new Set(['48', '79'])), 1);
  assert.equal(profileCombobox.resolveComboboxActiveIndex(options, new Set(['99'])), 0);
});
