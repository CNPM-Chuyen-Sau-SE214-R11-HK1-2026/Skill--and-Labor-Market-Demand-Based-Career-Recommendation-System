/**
 * W4-T4 browser acceptance against the real frontend + backend.
 * Requires Playwright, Chromium, and an isolated database seeded by Flyway.
 * Creates fresh candidate accounts; never replaces API responses with fixtures.
 */
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const web = process.env.E2E_FRONTEND_URL || 'http://localhost:3000';
const api = process.env.E2E_API_URL || 'http://localhost:8080/api/v1';
const output = path.resolve(__dirname, '../node_modules/.cache/w4-t4-acceptance');
const checks = [];
let browser;

function pass(name) {
  checks.push(name);
  console.log(`PASS ${checks.length}: ${name}`);
}

async function shown(locator) {
  await locator.first().waitFor({ state: 'visible', timeout: 15000 });
}

async function fits(page, name) {
  const size = await page.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  assert.ok(size.document <= size.viewport, `${name} overflow: ${JSON.stringify(size)}`);
  pass(`${name}: no horizontal overflow`);
}

async function activate(page, locator, touch) {
  await locator.scrollIntoViewIfNeeded();
  if (touch) await locator.tap();
  else await locator.click();
}

async function runFlow(width) {
  const touch = width < 1024;
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const runtimeErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('console', message => {
    // Failed-resource messages are expected in the intentional 400/404/offline cases.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) {
      consoleErrors.push(message.text());
    }
  });

  const credentials = {
    email: `w4-${width}-${randomUUID()}@example.com`,
    password: `W4-${randomUUID()}!`,
    fullName: `Ứng viên kiểm thử ${width}`,
  };
  const registered = await context.request.post(`${api}/auth/register`, { data: credentials });
  assert.equal(registered.status(), 201, await registered.text());
  await page.goto(`${web}/login`);
  await page.getByLabel('Email', { exact: false }).fill(credentials.email);
  await page.getByLabel('Mật khẩu', { exact: false }).fill(credentials.password);
  const loginResponse = page.waitForResponse(response => response.url() === `${api}/auth/login` && response.status() === 200);
  await activate(page, page.getByRole('button', { name: 'Đăng nhập', exact: true }), touch);
  const session = await (await loginResponse).json();
  assert.ok(session.accessToken && !session.accessToken.startsWith('mock-token-'));
  await page.waitForURL('**/dashboard');
  pass(`${width}: real login`);

  const noSkillsResponse = page.waitForResponse(response => response.url().includes('/recommendations?limit=10') && response.status() === 400);
  await page.goto(`${web}/recommendations`);
  assert.equal((await (await noSkillsResponse).json()).error, 'NO_SKILLS_DECLARED');
  await shown(page.getByRole('heading', { name: /Bạn chưa khai báo kỹ năng/ }));
  await activate(page, page.getByRole('button', { name: 'Cập nhật kỹ năng', exact: true }), touch);
  await page.waitForURL('**/profile');
  await shown(page.getByRole('button', { name: 'Khởi tạo hồ sơ', exact: true }));
  pass(`${width}: 400 NO_SKILLS_DECLARED guides candidate to profile`);

  await page.getByLabel('Tiêu đề nghề nghiệp (Headline)', { exact: true }).fill('Java Developer W4 acceptance');
  await page.getByLabel('Tổng số năm kinh nghiệm', { exact: true }).fill('1.23');
  await activate(page, page.getByRole('button', { name: 'Khởi tạo hồ sơ', exact: true }), touch);
  await shown(page.getByText('Số năm kinh nghiệm chỉ được có tối đa một chữ số thập phân.', { exact: true }));
  await page.getByLabel('Tổng số năm kinh nghiệm', { exact: true }).fill('2.5');
  const profileSaved = page.waitForResponse(response => response.url() === `${api}/profile` && response.request().method() === 'PUT');
  await activate(page, page.getByRole('button', { name: 'Khởi tạo hồ sơ', exact: true }), touch);
  const profileResponse = await profileSaved;
  assert.equal(profileResponse.status(), 200);
  assert.equal((await profileResponse.json()).yearsOfExperience, 2.5);
  await shown(page.getByText('Hồ sơ cá nhân đã được lưu thành công.', { exact: true }));
  await fits(page, `${width} profile`);
  await page.screenshot({ path: path.join(output, `${width}-profile.png`), fullPage: true });
  pass(`${width}: profile saved via real PUT; invalid precision rejected locally`);

  if (width < 1024) await activate(page, page.getByRole('tab', { name: /Kỹ năng cá nhân/ }), touch);
  await page.getByRole('combobox', { name: /Tìm kiếm & thêm kỹ năng/ }).fill('Java');
  const javaOption = page.getByRole('option').filter({ has: page.getByText('Java', { exact: true }) });
  await shown(javaOption);
  await activate(page, javaOption, touch);
  const dialog = page.getByRole('dialog', { name: 'Thêm kỹ năng vào hồ sơ', exact: true });
  await shown(dialog);
  await dialog.getByLabel('Số năm kinh nghiệm', { exact: true }).fill('1.23');
  await activate(page, dialog.getByRole('button', { name: 'Thêm kỹ năng', exact: true }), touch);
  await shown(dialog.getByRole('alert'));
  await dialog.getByLabel('Số năm kinh nghiệm', { exact: true }).fill('1.5');
  const skillSaved = page.waitForResponse(response => response.url() === `${api}/profile/skills` && response.request().method() === 'POST');
  await activate(page, dialog.getByRole('button', { name: 'Thêm kỹ năng', exact: true }), touch);
  assert.equal((await skillSaved).status(), 201);
  await dialog.waitFor({ state: 'hidden' });
  pass(`${width}: skill saved via real POST${touch ? ' with touch' : ''}`);

  const recommendationsResponse = page.waitForResponse(response => response.url().includes('/recommendations?limit=10') && response.status() === 200);
  await activate(page, page.getByRole('button', { name: 'Xem gợi ý nghề nghiệp', exact: true }), touch);
  const recResponse = await recommendationsResponse;
  assert.ok((await recResponse.request().allHeaders()).authorization?.startsWith('Bearer '));
  const recommendations = await recResponse.json();
  assert.equal(recommendations.length, 10);
  await page.locator('main article').nth(9).waitFor();
  const cards = page.locator('main article');
  assert.equal(await cards.count(), 10);
  for (let index = 0; index < recommendations.length; index++) {
    const item = recommendations[index];
    const card = cards.nth(index);
    assert.equal(await card.getByRole('heading').innerText(), item.occupationTitle);
    await shown(card.getByText(item.explanation, { exact: true }));
    for (const [label, value] of [
      ['Khớp kỹ năng', item.scoreBreakdown.skillMatchPct],
      ['Nhu cầu thị trường', item.scoreBreakdown.demandScore],
      ['Khớp nguyện vọng', item.scoreBreakdown.preferenceMatchPct],
    ]) assert.equal(Number(await card.getByRole('progressbar', { name: label, exact: true }).getAttribute('aria-valuenow')), value);
    assert.ok((await card.innerText()).includes(item.marketGrowth));
    assert.ok((await card.innerText()).includes(String(item.finalScore)));
  }
  await fits(page, `${width} recommendations`);
  await page.screenshot({ path: path.join(output, `${width}-recommendations.png`), fullPage: true });
  pass(`${width}: Top 10 order, scores, breakdown, growth and explanation match real response`);

  const gapResponse = page.waitForResponse(response => response.url().endsWith(`/recommendations/${recommendations[0].occupationId}/skill-gap`) && response.status() === 200);
  await activate(page, cards.first().getByRole('link', { name: /Xem khoảng cách kỹ năng/ }), touch);
  const gap = await (await gapResponse).json();
  await shown(page.getByRole('heading', { name: gap.occupationTitle, exact: true }));
  for (const [group, skills] of [
    ['Kỹ năng đã đáp ứng', gap.matchedSkills],
    ['Kỹ năng cốt lõi còn thiếu', gap.missingEssentialSkills],
    ['Kỹ năng bổ trợ còn thiếu', gap.missingOptionalSkills],
  ]) {
    const section = page.locator('main section').filter({ has: page.getByRole('heading', { name: `${group} (${skills.length})`, exact: true }) });
    await shown(section);
    if (skills.length === 0) assert.ok((await section.innerText()).includes('Không có kỹ năng bổ trợ') || (await section.innerText()).includes('chưa có kỹ năng') || (await section.innerText()).includes('đáp ứng toàn bộ'));
  }
  for (const item of [...gap.matchedSkills, ...gap.missingEssentialSkills, ...gap.missingOptionalSkills]) {
    const row = page.locator('main li').filter({ has: page.getByText(item.name, { exact: true }) });
    await shown(row);
    if (item.importanceWeight != null) assert.ok((await row.innerText()).includes(item.importanceWeight.toFixed(2)));
    if (item.priority) assert.ok((await row.innerText()).includes(item.priority));
    if (item.requiredImportance) assert.ok((await row.innerText()).includes(item.requiredImportance));
  }
  await fits(page, `${width} skill-gap`);
  await page.screenshot({ path: path.join(output, `${width}-skill-gap.png`), fullPage: true });
  await page.reload();
  await shown(page.getByRole('heading', { name: gap.occupationTitle, exact: true }));
  pass(`${width}: Skill Gap groups, priority, importance, weight and direct reload`);

  // Delay only delivery; the response is still produced by the real backend.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route('**/recommendations?limit=10', async route => { await hold; await route.continue(); });
  await page.goto(`${web}/recommendations`);
  await shown(page.getByText('Đang phân tích hồ sơ và tải Top 10 gợi ý nghề nghiệp...', { exact: true }));
  release();
  await page.locator('main article').nth(9).waitFor();
  await page.unroute('**/recommendations?limit=10');
  pass(`${width}: loading state while real request waits`);

  await context.setOffline(true);
  await activate(page, page.getByRole('button', { name: 'Tải lại gợi ý', exact: true }), touch);
  await shown(page.getByText('Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền và thử lại.', { exact: true }));
  assert.equal(await cards.count(), 0);
  await context.setOffline(false);
  await activate(page, page.getByRole('button', { name: 'Thử lại', exact: true }), touch);
  await page.locator('main article').nth(9).waitFor();
  pass(`${width}: offline error, no mock fallback, retry recovers`);

  await page.goto(`${web}/recommendations/9007199254740991/skill-gap`);
  await shown(page.getByRole('heading', { name: 'Không tìm thấy nghề nghiệp yêu cầu', exact: true }));
  await page.goto(`${web}/recommendations/not-a-number/skill-gap`);
  await shown(page.getByRole('heading', { name: 'Mã nghề nghiệp không hợp lệ', exact: true }));
  pass(`${width}: 404 and invalid occupation ID handled`);

  assert.deepEqual(runtimeErrors, [], 'Browser runtime errors');
  assert.deepEqual(consoleErrors, [], 'Unexpected console errors');
  pass(`${width}: no runtime or unexpected console errors`);
  await context.close();
}

// Run separately with --empty against an intentionally empty, isolated catalogue.
// This mode does not delete or alter catalogue data itself.
async function runEmptyFlow(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 1024 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const account = { email: `w4-empty-${randomUUID()}@example.com`, password: `W4-${randomUUID()}!`, fullName: 'Ứng viên kiểm tra dữ liệu rỗng' };
  const registered = await context.request.post(`${api}/auth/register`, { data: account });
  assert.equal(registered.status(), 201);
  const login = await context.request.post(`${api}/auth/login`, { data: { email: account.email, password: account.password } });
  assert.equal(login.status(), 200);
  const session = await login.json();
  const skills = await context.request.get(`${api}/skills?query=Java`);
  const java = (await skills.json()).find(skill => skill.name === 'Java');
  assert.ok(java, 'The isolated database must retain its skill dictionary');
  const saved = await context.request.post(`${api}/profile/skills`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    data: { skillId: java.id, proficiencyLevel: 'INTERMEDIATE', yearsExperience: 1.5 },
  });
  assert.equal(saved.status(), 201);
  await page.goto(`${web}/login`);
  await page.getByLabel('Email', { exact: false }).fill(account.email);
  await page.getByLabel('Mật khẩu', { exact: false }).fill(account.password);
  await activate(page, page.getByRole('button', { name: 'Đăng nhập', exact: true }), width < 1024);
  await page.waitForURL('**/dashboard');
  const response = page.waitForResponse(result => result.url().includes('/recommendations?limit=10') && result.status() === 200);
  await page.goto(`${web}/recommendations`);
  assert.deepEqual(await (await response).json(), []);
  await shown(page.getByRole('heading', { name: 'Chưa có gợi ý nghề nghiệp phù hợp', exact: true }));
  assert.equal(await page.locator('main article').count(), 0);
  await fits(page, `${width} empty recommendations`);
  await page.screenshot({ path: path.join(output, `${width}-empty.png`), fullPage: true });
  assert.deepEqual(errors, []);
  pass(`${width}: real 200 [] shows empty state, without mock results`);
  await context.close();
}

(async () => {
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    const emptyOnly = process.argv.includes('--empty');
    for (const width of [375, 390, 768, 1366]) await (emptyOnly ? runEmptyFlow(width) : runFlow(width));
    await writeFile(path.join(output, emptyOnly ? 'empty-results.json' : 'results.json'), JSON.stringify({ checks, passed: checks.length }, null, 2));
    console.log(`Completed ${checks.length} live checks. Screenshots: ${output}`);
  } catch (error) {
    for (const context of browser.contexts()) for (const page of context.pages()) {
      await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
      await writeFile(path.join(output, 'failure.txt'), await page.locator('body').innerText()).catch(() => {});
    }
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
