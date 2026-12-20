const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadTsModule(relativePath) {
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
    URLSearchParams,
    require: () => {
      throw new Error(`Unexpected import from ${relativePath}`);
    },
  });
  return moduleObj.exports;
}

const jobHelpers = loadTsModule('src/features/jobs/utils/jobHelpers.ts');

function walkFiles(dir) {
  const entries = readdirSync(dir);
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

test('formatJobSalary handles undisclosed, single-bound, and full ranges', () => {
  assert.equal(jobHelpers.formatJobSalary(null, null), 'Thỏa thuận');
  assert.match(jobHelpers.formatJobSalary(15000000, null), /^Từ 15\.000\.000/);
  assert.match(jobHelpers.formatJobSalary(null, 30000000), /^Đến 30\.000\.000/);
  assert.match(jobHelpers.formatJobSalary(15000000, 30000000), /15\.000\.000.*30\.000\.000/);
});

test('formatDeadline formats ISO dates and evergreen postings', () => {
  assert.equal(jobHelpers.formatDeadline(null), 'Tuyển thường trực');
  assert.equal(jobHelpers.formatDeadline('2027-12-31'), '31/12/2027');
});

test('parseJobFiltersFromParams and buildJobSearchParams round-trip cleanly', () => {
  const params = new URLSearchParams(
    'keyword=Java&occupationId=12&companyId=3&industry=IT&location=HCM&workMode=remote&experienceLevel=mid&salaryMin=15000000&salaryMax=35000000&page=2'
  );
  const parsed = jobHelpers.parseJobFiltersFromParams(params);
  assert.equal(parsed.keyword, 'Java');
  assert.equal(parsed.occupationId, 12);
  assert.equal(parsed.companyId, 3);
  assert.equal(parsed.industry, 'IT');
  assert.equal(parsed.workMode, 'REMOTE');
  assert.equal(parsed.experienceLevel, 'MID');
  assert.equal(parsed.page, 2);

  const built = jobHelpers.buildJobSearchParams(parsed);
  assert.equal(built.occupationId, '12');
  assert.equal(built.companyId, '3');
  assert.equal(built.workMode, 'REMOTE');
  assert.equal(built.page, '2');
});

test('validateSalaryFilter rejects negative and inverted ranges', () => {
  assert.ok(jobHelpers.validateSalaryFilter('-1', '').error);
  assert.ok(jobHelpers.validateSalaryFilter('30000000', '10000000').error);
  const valid = jobHelpers.validateSalaryFilter('15000000', '35000000');
  assert.equal(valid.error, null);
  assert.equal(valid.min, 15000000);
  assert.equal(valid.max, 35000000);
});

test('relatedJobsUrl and FR-28 links exist in OccupationDetailPage and RecommendationCard', () => {
  assert.equal(jobHelpers.relatedJobsUrl(42), '/jobs?occupationId=42');

  const occDetail = readFileSync(
    path.join(__dirname, '..', 'src/features/occupations/pages/OccupationDetailPage.tsx'),
    'utf8'
  );
  assert.match(occDetail, /\/jobs\?occupationId=\$\{data\.id\}/);
  assert.match(occDetail, /Xem việc làm liên quan/);

  const recCard = readFileSync(
    path.join(__dirname, '..', 'src/features/recommendations/components/RecommendationCard.tsx'),
    'utf8'
  );
  assert.match(recCard, /\/jobs\?occupationId=\$\{item\.occupationId\}/);
});

test('jobsRoutes enforces public vs ROLE_CANDIDATE routes properly', () => {
  const routesSource = readFileSync(
    path.join(__dirname, '..', 'src/features/jobs/jobsRoutes.tsx'),
    'utf8'
  );
  assert.match(routesSource, /path:\s*'\/jobs'[\s\S]*?roles:\s*\[\]/);
  assert.match(routesSource, /path:\s*'\/jobs\/:id'[\s\S]*?roles:\s*\[\]/);
  assert.match(routesSource, /path:\s*'\/jobs\/recommended'[\s\S]*?roles:\s*CANDIDATE_ROLES/);
  assert.match(routesSource, /path:\s*'\/profile\/saved-jobs'[\s\S]*?roles:\s*CANDIDATE_ROLES/);
});

test('ModerationPage displays read-only job details and jobs UI has no internal UC labels', () => {
  const moderationSource = readFileSync(
    path.join(__dirname, '..', 'src/features/admin/ModerationPage.tsx'),
    'utf8'
  );
  for (const field of ['occupationTitle', 'experienceLevel', 'jobStatus', 'applicationDeadline', 'benefits', 'skills']) {
    assert.ok(moderationSource.includes(field), `ModerationPage missing ${field}`);
  }

  const jobFiles = walkFiles(path.join(__dirname, '..', 'src/features/jobs'));
  for (const file of jobFiles) {
    const content = readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /\bUC-?(21|22|23|24)\b/, `Found internal UC label in ${file}`);
  }
});

test('SavedJobsPage revalidates on mount and JobListPage avoids hardcoded size=100 occupations fetch', () => {
  const savedJobsPage = readFileSync(
    path.join(__dirname, '..', 'src/features/jobs/pages/SavedJobsPage.tsx'),
    'utf8'
  );
  assert.match(savedJobsPage, /useEffect\(\(\) => \{\s*reload\(\);\s*\}, \[reload\]\)/);

  const jobListPage = readFileSync(
    path.join(__dirname, '..', 'src/features/jobs/pages/JobListPage.tsx'),
    'utf8'
  );
  assert.doesNotMatch(jobListPage, /size:\s*100/);
  assert.match(jobListPage, /options\?\.occupations/);
});
