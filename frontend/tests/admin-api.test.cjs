const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = readFileSync(path.join(__dirname, '../src/features/admin/adminApi.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function adapter({ rejectPost } = {}) {
  const calls = [];
  const page = { content: [], pageNumber: 0, pageSize: 10, totalElements: 0, totalPages: 0, last: true };
  const client = Object.fromEntries(['get', 'post', 'put', 'patch', 'delete'].map(method => [method,
    async (...args) => {
      calls.push([method, ...args]);
      if (method === 'post' && rejectPost) throw rejectPost;
      return { data: page };
    },
  ]));
  const exported = {};
  vm.runInNewContext(compiled, {
    exports: exported,
    URL,
    require: name => {
      if (name === '../../api/client') return { apiClient: client };
      if (name === '../../config/env') return { env: { API_BASE_URL: 'https://careerrec.example/api/v1' } };
      if (name === './model') return {};
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return { api: exported.adminApi, calls, page };
}

test('health check dùng URL gốc tường minh, không dùng đường dẫn ../ tương đối', async () => {
  const { api, calls } = adapter();
  await api.backendHealth();
  assert.equal(calls[0][1], 'https://careerrec.example/api/health');
});

for (const active of [true, false]) {
  test(`Users forwards email, role, active=${active}, pagination and cancellation`, async () => {
    const { api, calls, page } = adapter();
    const params = { email: 'candidate@test.invalid', role: 'ROLE_CANDIDATE', active, page: 0, size: 10 };
    const signal = new AbortController().signal;
    assert.equal(await api.users(params, signal), page);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'get');
    assert.equal(calls[0][1], '/admin/users');
    assert.equal(calls[0][2].params, params);
    assert.equal(calls[0][2].params.active, active);
    assert.equal('query' in calls[0][2].params, false);
    assert.equal(calls[0][2].signal, signal);
  });
}

test('Users without filters keeps optional parameters absent', async () => {
  const { api, calls, page } = adapter();
  const params = { page: 0, size: 20 };
  assert.equal(await api.users(params), page);
  assert.deepEqual(Object.keys(calls[0][2].params), ['page', 'size']);
});

test('Danh sách LMI gửi bộ lọc, trang và tín hiệu hủy đến máy chủ', async () => {
  const { api, calls, page } = adapter();
  const params = { query: 'SOC-15', region: 'HANOI', snapshotDate: '2026-12-01', page: 1, size: 20 };
  const signal = new AbortController().signal;
  assert.equal(await api.lmiRecords(params, signal), page);
  assert.equal(calls[0][1], '/admin/lmi/records');
  assert.equal(calls[0][2].params, params);
  assert.equal(calls[0][2].signal, signal);
});

test('Xếp hạng và chất lượng dữ liệu gọi endpoint tổng hợp riêng', async () => {
  const { api, calls } = adapter();
  await api.lmiRanking({ region: 'NATIONAL', snapshotDate: '2026-12-01' });
  await api.qualityIssues({ issue: 'OCCUPATION_WITHOUT_SKILLS', query: 'SOC', page: 2 });
  await api.recommendationAnalytics(90);
  assert.deepEqual(calls.map(call => call[1]), [
    '/admin/lmi/ranking', '/admin/data-quality/issues', '/admin/analytics/recommendations',
  ]);
  assert.equal(calls[0][2].params.snapshotDate, '2026-12-01');
  assert.equal(calls[1][2].params.page, 2);
  assert.equal(calls[2][2].params.days, 90);
});

test('Role and occupation-skill APIs from main survive conflict resolution', async () => {
  const { api, calls } = adapter();
  await api.role(12, 'ROLE_CANDIDATE');
  await api.occupationGroups();
  await api.skillCategories();
  await api.occupationSkills(7);
  const requirements = { importanceWeight: 0, isRequired: false };
  await api.updateMapping(7, 3, requirements);
  await api.removeMapping(7, 3);
  assert.deepEqual(calls.map(([method, url]) => [method, url]), [
    ['patch', '/admin/users/12/role'], ['get', '/admin/occupation-groups'],
    ['get', '/admin/skill-categories'], ['get', '/admin/occupations/7/skills'],
    ['put', '/admin/occupations/7/skills/3'], ['delete', '/admin/occupations/7/skills/3'],
  ]);
  assert.equal(calls[0][2].role, 'ROLE_CANDIDATE');
  assert.equal(calls[4][2], requirements);
});

test('LMI import sends one envelope request and propagates failure without retry', async () => {
  const failure = new Error('network timeout');
  const { api, calls } = adapter({ rejectPost: failure });
  const items = [{ occupationCode: 'SOC-15-1252', demandScore: 80, snapshotDate: '2026-11-01' }];
  await assert.rejects(api.importLmi(items), /network timeout/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'post');
  assert.equal(calls[0][1], '/admin/lmi/import');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][2])), { items });
});
