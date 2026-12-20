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
    URL,
    URLSearchParams,
    AbortController,
    Set,
    Promise,
    require: () => {
      throw new Error(`Unexpected import from ${relativePath}`);
    },
  });
  return moduleObj.exports;
}

const jobHelpers = loadTsModule('src/features/jobs/utils/jobHelpers.ts');
const { createSavedJobsController } = loadTsModule(
  'src/features/jobs/context/savedJobsController.ts'
);

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function flushMicrotasks() {
  return new Promise((resolve) => setImmediate(resolve));
}

function makeSavedItem(jobId, available = true) {
  return available
    ? {
        jobId,
        available: true,
        title: `Job ${jobId}`,
        companyName: `Company ${jobId}`,
        location: 'TP. Hồ Chí Minh',
        workMode: 'REMOTE',
        experienceLevel: 'MID',
        salaryMin: 20000000,
        salaryMax: 35000000,
        applicationDeadline: '2027-06-30',
        demo: false,
      }
    : {
        jobId,
        available: false,
      };
}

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

test('RC-04: inspectJobSearchParams normalizes invalid page/IDs and blocks inverted salary', () => {
  const hugePage = jobHelpers.inspectJobSearchParams(
    new URLSearchParams('page=999999999999999999999&occupationId=abc&companyId=0&workMode=SPACE&experienceLevel=CEO')
  );
  assert.equal(hugePage.filters.page, 0);
  assert.equal(hugePage.filters.occupationId, undefined);
  assert.equal(hugePage.filters.companyId, undefined);
  assert.equal(hugePage.filters.workMode, undefined);
  assert.equal(hugePage.filters.experienceLevel, undefined);
  assert.equal(hugePage.warnings.length, 5);
  assert.equal(hugePage.salaryError, null);

  const invertedSalary = jobHelpers.inspectJobSearchParams(
    new URLSearchParams('salaryMin=30000000&salaryMax=10000000')
  );
  assert.ok(invertedSalary.salaryError);
  assert.equal(invertedSalary.filters.salaryMin, undefined);
  assert.equal(invertedSalary.filters.salaryMax, undefined);

  const negativeSalary = jobHelpers.inspectJobSearchParams(
    new URLSearchParams('salaryMin=-5000000')
  );
  assert.ok(negativeSalary.salaryError);
  assert.equal(negativeSalary.filters.salaryMin, undefined);

  const fr28 = jobHelpers.inspectJobSearchParams(new URLSearchParams('occupationId=42'));
  assert.equal(fr28.filters.occupationId, 42);
  assert.equal(fr28.warnings.length, 0);
  assert.equal(fr28.salaryError, null);
});

test('Zelrious #1 & #2: toSafeHttpUrl blocks dangerous schemes and JobScoreBreakdown renders notes', () => {
  assert.equal(jobHelpers.toSafeHttpUrl('https://example.com/career'), 'https://example.com/career');
  assert.equal(jobHelpers.toSafeHttpUrl('http://example.com'), 'http://example.com/');
  assert.equal(jobHelpers.toSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(jobHelpers.toSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(jobHelpers.toSafeHttpUrl('/relative/path'), null);
  assert.equal(jobHelpers.toSafeHttpUrl('   '), null);
  assert.equal(jobHelpers.toSafeHttpUrl(null), null);

  const breakdownSource = readFileSync(
    path.join(__dirname, '..', 'src/features/jobs/components/JobScoreBreakdown.tsx'),
    'utf8'
  );
  assert.match(breakdownSource, /unmatchedOrMissingNotes/);
});

test('RC-01: toggle and remove catch API failures without rejecting or faking success', async () => {
  const snapshots = [];
  let shouldFailSave = true;
  let shouldFailRemove = true;
  const controller = createSavedJobsController({
    getSavedJobs: async () => [makeSavedItem(10)],
    saveJob: async (id) => {
      if (shouldFailSave) throw new Error('Tin vừa bị ẩn');
      return makeSavedItem(id);
    },
    removeSavedJob: async () => {
      if (shouldFailRemove) throw new Error('Mất kết nối máy chủ');
    },
    extractErrorMessage: (cause, fallback) => (cause instanceof Error ? cause.message : fallback),
    isAborted: () => false,
    onChange: (snap) => snapshots.push(snap),
  });

  controller.setEnabled(true);
  await flushMicrotasks();
  assert.equal(controller.getSnapshot().items.length, 1);
  assert.equal(controller.getSnapshot().error, null);

  const saveOk = await controller.toggle(20);
  assert.equal(saveOk, false);
  assert.equal(controller.getSnapshot().actionError, 'Tin vừa bị ẩn');
  assert.equal(controller.getSnapshot().actionErrorJobId, 20);
  assert.equal(controller.getSnapshot().error, null);
  assert.equal(controller.getSnapshot().items.length, 1);
  assert.equal(controller.getSnapshot().pendingIds.size, 0);

  const removeOk = await controller.remove(10);
  assert.equal(removeOk, false);
  assert.equal(controller.getSnapshot().actionError, 'Mất kết nối máy chủ');
  assert.equal(controller.getSnapshot().actionErrorJobId, 10);
  assert.equal(controller.getSnapshot().items.length, 1);
  assert.equal(controller.getSnapshot().pendingIds.size, 0);

  // Retry succeeds after backend/network recovers and preserves unrelated items.
  shouldFailSave = false;
  assert.equal(await controller.toggle(20), true);
  assert.equal(controller.getSnapshot().actionError, null);
  assert.deepEqual(
    Array.from(controller.getSnapshot().items, (item) => item.jobId),
    [20, 10]
  );

  shouldFailRemove = false;
  assert.equal(await controller.remove(10), true);
  assert.deepEqual(
    Array.from(controller.getSnapshot().items, (item) => item.jobId),
    [20]
  );
  controller.dispose();
});

test('RC-02: GET failure blocks toggle safely until reload succeeds', async () => {
  let failGet = true;
  let saveCalls = 0;
  const controller = createSavedJobsController({
    getSavedJobs: async () => {
      if (failGet) throw new Error('API lỗi 500');
      return [makeSavedItem(7)];
    },
    saveJob: async (id) => {
      saveCalls += 1;
      return makeSavedItem(id);
    },
    removeSavedJob: async () => {},
    extractErrorMessage: (cause, fallback) => (cause instanceof Error ? cause.message : fallback),
    isAborted: () => false,
    onChange: () => {},
  });

  controller.setEnabled(true);
  await flushMicrotasks();
  assert.equal(controller.getSnapshot().error, 'API lỗi 500');
  assert.equal(controller.getSnapshot().hasLoaded, false);
  assert.equal(controller.isSaved(7), false);
  assert.equal(await controller.toggle(8), false);
  assert.equal(saveCalls, 0);

  failGet = false;
  controller.reload();
  await flushMicrotasks();
  assert.equal(controller.getSnapshot().error, null);
  assert.equal(controller.getSnapshot().hasLoaded, true);
  assert.equal(controller.isSaved(7), true);
  assert.equal(await controller.toggle(8), true);
  assert.equal(saveCalls, 1);
  controller.dispose();
});

test('RC-03: reload during mutation is queued, stale GET never overwrites, sessions isolate', async () => {
  const removeDeferred = createDeferred();
  const staleGetDeferred = createDeferred();
  let getCount = 0;

  const controller = createSavedJobsController({
    getSavedJobs: async () => {
      getCount += 1;
      if (getCount === 1) return [makeSavedItem(1)];
      if (getCount === 2) return staleGetDeferred.promise;
      return [makeSavedItem(2, false)];
    },
    saveJob: async (id) => makeSavedItem(id, true),
    removeSavedJob: async () => removeDeferred.promise,
    extractErrorMessage: (cause, fallback) => (cause instanceof Error ? cause.message : fallback),
    isAborted: () => false,
    onChange: () => {},
  });

  // Initial load settles -> loadVersion = 1.
  controller.setEnabled(true);
  await flushMicrotasks();
  assert.equal(controller.getSnapshot().loadVersion, 1);
  assert.deepEqual(
    Array.from(controller.getSnapshot().items, (item) => item.jobId),
    [1]
  );

  // Start a GET (#2) that stays in flight while a mutation (remove) starts.
  controller.reload();
  assert.equal(getCount, 2);
  assert.equal(controller.getSnapshot().hasLoaded, true);
  assert.equal(controller.getSnapshot().isLoading, true);
  assert.equal(await controller.toggle(2), false);

  const removePromise = controller.remove(1);
  // Queue a reload while mutation is in flight.
  controller.reload();
  assert.equal(controller.getSnapshot().isRevalidating, true);
  assert.equal(getCount, 2);
  assert.equal(await controller.toggle(2), false);

  // Resolve the stale GET (#2) with old data; must be ignored.
  staleGetDeferred.resolve([makeSavedItem(99)]);
  await flushMicrotasks();
  assert.deepEqual(
    Array.from(controller.getSnapshot().items, (item) => item.jobId),
    [1]
  );

  // Finish mutation -> queued revalidation (#3) runs automatically and redacts hidden job 2.
  removeDeferred.resolve();
  assert.equal(await removePromise, true);
  await flushMicrotasks();
  assert.equal(getCount, 3);
  assert.equal(controller.getSnapshot().isRevalidating, false);
  assert.equal(controller.getSnapshot().loadVersion, 2);
  assert.equal(controller.getSnapshot().items.length, 1);
  assert.equal(controller.getSnapshot().items[0].jobId, 2);
  assert.equal(controller.getSnapshot().items[0].available, false);

  // Switching session clears all state cleanly.
  controller.setEnabled(false);
  assert.equal(controller.getSnapshot().items.length, 0);
  assert.equal(controller.getSnapshot().hasLoaded, false);
  assert.equal(controller.getSnapshot().loadVersion, 0);
  controller.dispose();
});
