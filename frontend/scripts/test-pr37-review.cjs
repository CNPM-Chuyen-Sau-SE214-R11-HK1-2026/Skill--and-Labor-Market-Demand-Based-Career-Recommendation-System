// Run against a seeded, isolated Candidate/Admin environment.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const web = process.env.E2E_FRONTEND_URL;
const api = process.env.E2E_API_URL;
assert.ok(web && api, 'Set E2E_FRONTEND_URL and E2E_API_URL to an isolated environment.');

async function json(response, expected = 200) {
  assert.equal(response.status(), expected, await response.text());
  return response.json();
}

async function login(page, account) {
  await page.goto(web + '/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(account.password);
  const response = page.waitForResponse(result => result.url() === api + '/auth/login');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  return json(await response);
}

async function checkCatalog(page, request) {
  const [group] = await json(await request.get(api + '/occupations/groups'));
  const { content: [occupation] } = await json(await request.get(api + '/occupations?size=1'));
  const catalogRequests = [];
  await page.route(url => url.pathname === '/api/v1/occupations', async route => {
    const params = new URL(route.request().url()).searchParams;
    catalogRequests.push(params);
    const pageNumber = Number(params.get('page') ?? 0);
    await route.fulfill({ json: { content: [occupation], totalElements: 18, totalPages: 2, pageNumber, pageSize: 9, last: pageNumber === 1 } });
  });
  await page.goto(web + '/occupations');
  await page.getByRole('combobox', { name: 'Nhóm nghề' }).selectOption(String(group.id));
  await page.waitForURL(url => url.searchParams.get('groupId') === String(group.id));
  await page.getByRole('search').getByRole('textbox').fill(occupation.code);
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await page.waitForURL(url => url.searchParams.get('q') === occupation.code);
  await page.getByRole('combobox', { name: 'Sắp xếp' }).selectOption('demandScore,desc');
  await page.waitForURL(url => url.searchParams.get('sort') === 'demandScore,desc');
  await page.getByRole('button', { name: 'Trang sau' }).click();

  function verifyUrl(expectedPage) {
    const url = new URL(page.url());
    assert.equal(url.searchParams.get('groupId'), String(group.id));
    assert.equal(url.searchParams.get('q'), occupation.code);
    assert.equal(url.searchParams.get('sort'), 'demandScore,desc');
    assert.equal(url.searchParams.get('page'), expectedPage);
  }

  await page.waitForURL(url => url.searchParams.get('page') === '1');
  verifyUrl('1');
  await page.reload();
  await page.getByRole('button', { name: 'Trang trước' }).waitFor();
  assert.equal(await page.getByRole('combobox', { name: 'Nhóm nghề' }).inputValue(), String(group.id));
  assert.equal(await page.getByRole('combobox', { name: 'Sắp xếp' }).inputValue(), 'demandScore,desc');
  assert.equal(await page.getByRole('search').getByRole('textbox').inputValue(), occupation.code);
  assert.equal(await page.getByRole('button', { name: '2', exact: true }).getAttribute('aria-current'), 'page');
  const requestParams = catalogRequests.at(-1);
  assert.equal(requestParams.get('query'), occupation.code);
  assert.equal(requestParams.get('groupId'), String(group.id));
  assert.equal(requestParams.get('sort'), 'demandScore,desc');
  assert.equal(requestParams.get('page'), '1');
  await page.goBack();
  await page.waitForURL(url => !url.searchParams.has('page'));
  verifyUrl(null);
  await page.goForward();
  await page.waitForURL(url => url.searchParams.get('page') === '1');
  verifyUrl('1');
  console.log('PASS catalog filter, URL, reload and Back/Forward');
  await page.unrouteAll({ behavior: 'wait' });
}

async function checkCandidate(context, page) {
  const account = { email: 'pr37-' + randomUUID() + '@example.com', password: 'W37-' + randomUUID() + '!', fullName: 'Ứng viên PR 37' };
  await json(await context.request.post(api + '/auth/register', { data: account }), 201);
  const session = await login(page, account);
  await page.waitForURL('**/dashboard');
  const options = { headers: { Authorization: 'Bearer ' + session.accessToken } };
  const skills = await json(await context.request.get(api + '/skills?query=Java'));
  const skill = skills.find(item => item.code === 'SK-JAVA');
  assert.ok(skill, 'Missing seeded Java skill');
  await json(await context.request.post(api + '/profile/skills', {
    ...options,
    data: { skillId: skill.id, proficiencyLevel: 'INTERMEDIATE', yearsExperience: 1 },
  }), 201);

  async function openDashboard(navigate) {
    const preview = page.waitForResponse(result => result.url().startsWith(api + '/recommendations/preview?') && result.status() === 200);
    await navigate();
    return json(await preview);
  }
  const suggestions = await openDashboard(() => page.reload());
  await openDashboard(() => page.reload());
  await page.getByRole('region', { name: 'Lối tắt nhanh' })
    .getByRole('link', { name: /Lịch sử gợi ý/ }).waitFor();
  const history = await json(await context.request.get(api + '/recommendations/history', options));
  assert.equal(history.totalElements, 0);
  assert.ok(suggestions.length > 0);
  console.log('PASS Dashboard preview and reload leave history empty');

  for (const suggestion of suggestions) {
    await json(await context.request.post(api + '/profile/saved-occupations/' + suggestion.occupationId, options));
  }
  const detailRequests = [];
  const countDetails = request => {
    if (/\/api\/v1\/occupations\/\d+(?:\?|$)/.test(request.url())) detailRequests.push(request.url());
  };
  page.on('request', countDetails);
  await page.goto(web + '/profile/saved');
  await page.getByRole('heading', { name: suggestions[0].occupationTitle }).first().waitFor();
  const saved = await json(await context.request.get(api + '/profile/saved-occupations', options));
  assert.equal(saved.length, suggestions.length);
  assert.ok(saved.every(item => Object.hasOwn(item, 'demandScore')));
  assert.deepEqual(detailRequests, []);
  page.off('request', countDetails);
  console.log('PASS saved occupations display without per-item detail requests');

  await page.route(api + '/profile', route => route.fulfill({ status: 503, json: { message: 'Profile unavailable' } }));
  await page.route(api + '/profile/skills', route => route.fulfill({ status: 503, json: { message: 'Skills unavailable' } }));
  await page.goto(web);
  const preview = page.getByRole('article', { name: 'Tóm tắt không gian hồ sơ ứng viên' });
  await preview.getByRole('button', { name: 'Thử tải lại hồ sơ' }).waitFor();
  await preview.getByRole('button', { name: 'Thử tải lại kỹ năng' }).waitFor();
  assert.equal(await preview.getByText('Bạn chưa khai báo kỹ năng nào.', { exact: false }).count(), 0);
  await page.unrouteAll({ behavior: 'wait' });
  await preview.getByRole('button', { name: 'Thử tải lại hồ sơ' }).click();
  await preview.getByText('Bạn chưa tạo hồ sơ cá nhân.').waitFor();
  await preview.getByRole('button', { name: 'Thử tải lại kỹ năng' }).click();
  await preview.getByText('Kỹ năng đã khai báo (1)').waitFor();
  console.log('PASS independent profile/skills errors and retry');

  for (let i = 0; i < 2; i++) {
    await json(await context.request.get(api + '/recommendations?limit=2', options));
  }
  await page.getByRole('button', { name: 'Chuyển sang chế độ tối' }).click();
  await page.goto(web + '/recommendations/history');
  assert.equal(await page.locator('[data-candidate-theme]').getAttribute('data-theme'), 'dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'), null);
  const historyRow = page.locator('main article').nth(1);
  await historyRow.waitFor();
  assert.equal(await historyRow.evaluate(element => getComputedStyle(element).backgroundColor), 'rgb(15, 23, 42)');

  await page.goto(web + '/recommendations/compare?ids=' + suggestions.map(item => item.occupationId).join(','));
  const compareHeader = page.getByRole('table').locator('thead th').first();
  await compareHeader.waitFor();
  assert.equal(await compareHeader.evaluate(element => getComputedStyle(element).backgroundColor), 'rgba(96, 165, 250, 0.14)');
  console.log('PASS dark surfaces in history and comparison');
  await page.goto(web);
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await page.waitForURL('**/login');
  await page.goto(web + '/profile/saved');
  await page.waitForURL('**/login');
  console.log('PASS desktop logout and persistent scoped Candidate theme');
}

async function checkAdmin(page) {
  if (!process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD) {
    console.log('SKIP Admin browser check: set isolated E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
    return;
  }
  await login(page, { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD });
  await page.waitForURL('**/admin');
  if (process.env.E2E_STUDIO_V2 === '1') await page.locator('[data-density]').waitFor();
  const colors = () => page.evaluate(() => {
    const admin = document.querySelector('[data-density]');
    return {
      rootScheme: getComputedStyle(document.documentElement).colorScheme,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
      studioBackground: admin && getComputedStyle(admin).backgroundColor,
      studioColor: admin && getComputedStyle(admin).color,
    };
  });
  const fromDark = await colors();
  assert.equal(await page.locator('[data-theme="dark"]').count(), 0);
  await page.goto(web);
  await page.getByRole('button', { name: 'Chuyển sang chế độ sáng' }).click();
  await page.goto(web + '/admin');
  assert.deepEqual(await colors(), fromDark);
  console.log('PASS Candidate theme does not change Admin document styles');
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();
    await checkCatalog(page, context.request);
    await checkCandidate(context, page);
    await checkAdmin(page);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
