/** Live W5-T4 acceptance. Requires W4-T1 + W5-T2 backend and seeded isolated PostgreSQL. The comparison section exercises FR-18 GET /recommendations/compare (W5-T1, integrated by MP-66/W6-T2). */
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const web = process.env.E2E_FRONTEND_URL || 'http://localhost:3000';
const api = process.env.E2E_API_URL || 'http://localhost:8080/api/v1';
const output = path.resolve(__dirname, '../node_modules/.cache/w5-t4-acceptance');
const checks = [];
let browser;

function pass(name) { checks.push(name); console.log(`PASS ${checks.length}: ${name}`); }
async function visible(locator) { await locator.first().waitFor({ state: 'visible', timeout: 15000 }); }
async function activate(locator, touch) {
  await locator.scrollIntoViewIfNeeded();
  if (touch) await locator.tap();
  else await locator.click();
}
async function fits(page, name) {
  const dimensions = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(dimensions[0] <= dimensions[1], `${name}: overflow ${dimensions}`);
  pass(`${name}: responsive`);
}
async function createAccount(context, width) {
  const account = { email: `w5-${width}-${randomUUID()}@example.com`, password: `W5-${randomUUID()}!`, fullName: `Ứng viên W5 kiểm thử ${width}` };
  const result = await context.request.post(`${api}/auth/register`, { data: account });
  assert.equal(result.status(), 201, await result.text());
  return account;
}
async function login(page, account, touch) {
  await page.goto(`${web}/login`);
  await page.getByLabel('Email', { exact: false }).fill(account.email);
  await page.getByLabel('Mật khẩu', { exact: false }).fill(account.password);
  const result = page.waitForResponse(response => response.url() === `${api}/auth/login` && response.status() === 200);
  await activate(page.getByRole('button', { name: 'Đăng nhập', exact: true }), touch);
  const session = await (await result).json();
  assert.ok(session.accessToken && !session.accessToken.startsWith('mock-token-'));
  await page.waitForURL('**/dashboard');
  return session;
}

async function run(width) {
  const touch = width < 1024;
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  const warnings = [];
  const unexpectedHttpErrors = [];
  const compareRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  let allowExpectedCompareErrors = false;
  page.on('response', response => {
    // A fresh account has no CandidateProfile until its first PUT.
    const expectedMissingProfile = response.status() === 404 && response.url() === `${api}/profile`;
    const expectedCompareError =
      allowExpectedCompareErrors &&
      ((response.status() === 400 && response.url().includes('/recommendations/compare')) ||
        (response.status() === 404 && (response.url().includes('/recommendations/compare') || response.url().includes('/occupations/999999'))));
    if (response.status() >= 400 && !expectedMissingProfile && !expectedCompareError) {
      unexpectedHttpErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('request', request => { if (request.url().startsWith(api) && request.url().includes('/compare')) compareRequests.push(request.url()); });
  await page.goto(`${web}/profile/saved`);
  await page.waitForURL('**/login');
  pass(`${width}: saved route requires login`);
  const account = await createAccount(context, width);
  const session = await login(page, account, touch);
  const headers = { Authorization: `Bearer ${session.accessToken}` };

  await page.goto(`${web}/recommendations/history`);
  await visible(page.getByRole('heading', { name: 'Bạn chưa có lịch sử gợi ý', exact: true }));
  const nav = page.getByRole('navigation', { name: 'Điều hướng ứng viên', exact: true });
  async function openNavigation() {
    if (!await nav.isVisible()) await activate(page.getByRole('button', { name: 'Menu', exact: true }), touch);
  }
  await openNavigation();
  assert.equal(await nav.getByRole('link').count(), 7);
  assert.equal(await nav.locator('[aria-current="page"]').count(), 1);
  assert.equal(await nav.locator('[aria-current="page"]').innerText(), 'Lịch sử gợi ý');
  await fits(page, `${width} history empty`);
  await page.goto(`${web}/profile/saved`);
  await visible(page.getByRole('heading', { name: 'Bạn chưa lưu nghề nào', exact: true }));
  pass(`${width}: real empty history and saved list; menu active state`);

  await context.setOffline(true);
  await activate(page.getByRole('button', { name: 'Tải lại danh sách', exact: true }), touch);
  await visible(page.getByRole('alert').filter({ hasText: /Không thể kết nối/ }));
  await context.setOffline(false);
  await activate(page.getByRole('button', { name: 'Thử lại', exact: true }), touch);
  await visible(page.getByRole('heading', { name: 'Bạn chưa lưu nghề nào', exact: true }));
  pass(`${width}: saved-list load error and retry use real API`);

  await context.setOffline(true);
  await openNavigation();
  await activate(nav.getByRole('link', { name: 'Lịch sử gợi ý', exact: true }), touch);
  await visible(page.getByRole('alert').filter({ hasText: /Không thể kết nối/ }));
  await context.setOffline(false);
  await activate(page.getByRole('button', { name: 'Thử lại', exact: true }), touch);
  await visible(page.getByRole('heading', { name: 'Bạn chưa có lịch sử gợi ý', exact: true }));
  pass(`${width}: history load error and retry use real API`);

  await openNavigation();
  await activate(nav.getByRole('link', { name: 'Hồ sơ & kỹ năng', exact: true }), touch);
  await visible(page.getByRole('button', { name: 'Khởi tạo hồ sơ', exact: true }));
  const headline = page.getByLabel('Tiêu đề nghề nghiệp (Headline)', { exact: true });
  await headline.fill('Unsaved W5 navigation test');
  await fits(page, `${width} profile actions`);
  await activate(page.getByRole('button', { name: 'Nghề đã lưu', exact: true }), touch);
  await visible(page.getByRole('dialog', { name: 'Thay đổi chưa được lưu', exact: true }));
  await activate(page.getByRole('button', { name: 'Ở lại trang', exact: true }), touch);
  assert.equal(await headline.inputValue(), 'Unsaved W5 navigation test');
  await activate(page.getByRole('button', { name: 'Nghề đã lưu', exact: true }), touch);
  await activate(page.getByRole('button', { name: 'Rời khỏi không lưu', exact: true }), touch);
  await page.waitForURL('**/profile/saved');
  pass(`${width}: unsaved profile guards navigation to saved occupations`);

  const dictionary = await context.request.get(`${api}/skills?query=Java`);
  const java = (await dictionary.json()).find(item => item.name === 'Java');
  assert.ok(java);
  const skill = await context.request.post(`${api}/profile/skills`, { headers, data: { skillId: java.id, proficiencyLevel: 'INTERMEDIATE', yearsExperience: 1.5 } });
  assert.equal(skill.status(), 201);
  const recResult = page.waitForResponse(response => response.url().includes('/recommendations?limit=10') && response.status() === 200);
  await page.goto(`${web}/recommendations`);
  const recommendations = await (await recResult).json();
  const occupation = recommendations[0];
  await visible(page.locator('main article').nth(9));

  let releaseSave;
  const gate = new Promise(resolve => { releaseSave = resolve; });
  let saveRequests = 0;
  await page.route(`**/profile/saved-occupations/${occupation.occupationId}`, async route => {
    if (route.request().method() === 'POST') { saveRequests++; await gate; }
    await route.continue();
  });
  const saveButton = page.locator('main article').first().getByRole('button', { name: `Lưu nghề ${occupation.occupationTitle}`, exact: true });
  const savedResponse = page.waitForResponse(response => response.url().endsWith(`/profile/saved-occupations/${occupation.occupationId}`) && response.request().method() === 'POST');
  await activate(saveButton, touch);
  assert.equal(await saveButton.isDisabled(), true);
  releaseSave();
  const saved = await savedResponse;
  assert.equal(saved.status(), 200, await saved.text());
  assert.equal(saved.request().postData(), null, 'W5-T2 POST must not contain a body');
  await visible(page.locator('main article').first().getByRole('button', { name: `Bỏ lưu nghề ${occupation.occupationTitle}`, exact: true }));
  assert.equal(saveRequests, 1);
  await page.unroute(`**/profile/saved-occupations/${occupation.occupationId}`);
  pass(`${width}: real save POST without body, pending action disabled`);

  await activate(page.locator('main article').first().getByRole('link', { name: /Xem khoảng cách kỹ năng/ }), touch);
  const gapSavedButton = page.getByRole('button', { name: `Bỏ lưu nghề ${occupation.occupationTitle}`, exact: true });
  await visible(gapSavedButton);
  assert.equal(await gapSavedButton.getAttribute('aria-pressed'), 'true');
  await openNavigation();
  assert.equal(await nav.locator('[aria-current="page"]').innerText(), 'Gợi ý cho bạn');
  if (width <= 760) await page.keyboard.press('Escape');
  pass(`${width}: save state synchronized to Skill Gap`);

  await page.goto(`${web}/profile/saved`);
  await visible(page.getByRole('heading', { name: occupation.occupationTitle, exact: true }));
  await page.reload();
  await visible(page.getByRole('heading', { name: occupation.occupationTitle, exact: true }));
  await fits(page, `${width} saved list`);
  await page.screenshot({ path: path.join(output, `${width}-saved.png`), fullPage: true });
  pass(`${width}: saved occupations persist after reload`);

  await context.setOffline(true);
  await activate(page.getByRole('button', { name: `Bỏ lưu nghề ${occupation.occupationTitle}`, exact: true }), touch);
  await visible(page.getByRole('alert').filter({ hasText: /Không thể kết nối/ }));
  await visible(page.getByRole('heading', { name: occupation.occupationTitle, exact: true }));
  await context.setOffline(false);
  const deletion = page.waitForResponse(response => response.url().endsWith(`/profile/saved-occupations/${occupation.occupationId}`) && response.request().method() === 'DELETE');
  await activate(page.getByRole('button', { name: `Bỏ lưu nghề ${occupation.occupationTitle}`, exact: true }), touch);
  const deleted = await deletion;
  assert.equal(deleted.status(), 204);
  assert.equal(deleted.request().postData(), null);
  await visible(page.getByRole('heading', { name: 'Bạn chưa lưu nghề nào', exact: true }));
  pass(`${width}: failed delete preserves UI; retry deletes via bodyless DELETE`);

  for (let index = 0; index < 11; index++) {
    const result = await context.request.get(`${api}/recommendations?limit=10`, { headers });
    assert.equal(result.status(), 200);
  }
  const historyResponse = page.waitForResponse(response => response.url().includes('/recommendations/history?page=0&size=10') && response.status() === 200);
  await openNavigation();
  await activate(nav.getByRole('link', { name: 'Lịch sử gợi ý', exact: true }), touch);
  const history = await (await historyResponse).json();
  await visible(page.locator('main article').nth(9));
  assert.ok(history.totalElements >= 12);
  assert.equal(await page.locator('main article').count(), 10);
  const first = page.locator('main article').first();
  assert.equal(await first.getByRole('heading').innerText(), history.content[0].occupationTitle);
  assert.ok((await first.innerText()).includes(history.content[0].matchScore.toLocaleString('vi-VN', { maximumFractionDigits: 1 })));
  assert.ok((await first.innerText()).includes(String(history.content[0].skillGapCount)));
  assert.equal(await first.locator('time').getAttribute('datetime'), history.content[0].recommendationDate);
  await fits(page, `${width} history`);
  await page.screenshot({ path: path.join(output, `${width}-history.png`), fullPage: true });
  const nextHistoryResponse = page.waitForResponse(response => response.url().includes('/recommendations/history?page=1&size=10') && response.status() === 200);
  await activate(page.getByRole('button', { name: 'Trang sau', exact: true }), touch);
  await page.waitForURL('**/recommendations/history?page=1');
  const nextHistory = await (await nextHistoryResponse).json();
  await page.waitForFunction(count => document.querySelectorAll('main article').length === count, nextHistory.content.length);
  assert.equal(nextHistory.content.length, Math.min(10, history.totalElements - 10));
  await page.reload();
  await visible(page.locator('main article').nth(1));
  await activate(page.locator('main article').first().getByRole('link', { name: /Xem lại Skill Gap/ }), touch);
  await visible(page.getByRole('heading', { name: occupation.occupationTitle, exact: true }));
  pass(`${width}: real history fields, pagination, reload and reopen Skill Gap`);

  await openNavigation();
  await activate(nav.getByRole('link', { name: 'So sánh nghề', exact: true }), touch);
  await visible(page.getByRole('heading', { name: 'So sánh nghề nghiệp', exact: true }));
  await visible(page.getByText(/Chọn tối thiểu 2 nghề/));
  assert.equal(await page.getByRole('button', { name: 'So sánh chi tiết', exact: true }).isDisabled(), true);
  await visible(page.locator('main article').nth(4));

  // 1 occupation selected: still blocked (< 2)
  await activate(page.locator('main article').nth(0).getByRole('button', { name: 'Chọn nghề', exact: true }), touch);
  await visible(page.getByRole('heading', { name: 'Nghề đã chọn (1/4)', exact: true }));
  assert.equal(await page.getByRole('button', { name: 'So sánh chi tiết', exact: true }).isDisabled(), true);

  // 2 occupations selected: real GET /recommendations/compare in exact requested order
  const compare2Promise = page.waitForResponse(response => response.url().includes('/recommendations/compare') && response.status() === 200);
  await activate(page.locator('main article').nth(1).getByRole('button', { name: 'Chọn nghề', exact: true }), touch);
  await visible(page.locator('table'));
  const compare2Result = await compare2Promise;
  const compare2Body = await compare2Result.json();
  assert.ok(Array.isArray(compare2Body) && compare2Body.length === 2, 'compare returns exactly 2 items');
  const requested2Ids = (new URL(compare2Result.url()).searchParams.get('occupationIds') || '').split(',').map(Number);
  assert.deepEqual(compare2Body.map(item => item.occupationId), requested2Ids, 'compare preserves the requested ID order');
  await visible(page.getByRole('heading', { name: 'Nghề đã chọn (2/4)', exact: true }));

  // Null-data preservation check on real API response (lmi === null or salary.entry/mid === null)
  const tableText2 = await page.locator('table').innerText();
  if (compare2Body.some(item => item.lmi === null)) {
    assert.ok(tableText2.includes('Chưa có dữ liệu thị trường'), 'null LMI must render explicit no-data message');
  }
  if (compare2Body.some(item => item.salary.entry === null || item.salary.mid === null)) {
    assert.ok(tableText2.includes('Chưa có dữ liệu'), 'null salary must render explicit no-data message');
  }

  // Rapid selection changes up to the 4-occupation cap (2 -> 3 -> 4)
  await activate(page.locator('main article').nth(2).getByRole('button', { name: 'Chọn nghề', exact: true }), touch);
  const compare4Promise = page.waitForResponse(response => {
    if (!response.url().includes('/recommendations/compare') || response.status() !== 200) return false;
    const ids = (new URL(response.url()).searchParams.get('occupationIds') || '').split(',').filter(Boolean);
    return ids.length === 4;
  });
  await activate(page.locator('main article').nth(3).getByRole('button', { name: 'Chọn nghề', exact: true }), touch);
  const compare4Result = await compare4Promise;
  const compare4Body = await compare4Result.json();
  assert.equal(compare4Body.length, 4, 'compare returns exactly 4 items at max limit');
  const requested4Ids = (new URL(compare4Result.url()).searchParams.get('occupationIds') || '').split(',').map(Number);
  assert.deepEqual(compare4Body.map(item => item.occupationId), requested4Ids, '4-item compare preserves exact ID order');
  await visible(page.getByRole('heading', { name: 'Nghề đã chọn (4/4)', exact: true }));
  await visible(page.getByText(/Đã đạt giới hạn 4 nghề so sánh/).first());
  // 5th unselected occupation button must be disabled
  assert.equal(await page.locator('main article').nth(4).getByRole('button', { name: 'Chọn nghề', exact: true }).isDisabled(), true);
  assert.equal(await page.locator('table thead th').count(), 5, '1 criterion header + 4 occupation columns');
  await fits(page, `${width} comparison 4-items`);

  // Reload preserves 4-occupation URL selection and ordered table
  await page.reload();
  await visible(page.getByRole('heading', { name: 'Nghề đã chọn (4/4)', exact: true }));
  await visible(page.locator('table'));
  assert.equal(await page.locator('table thead th').count(), 5);
  await page.screenshot({ path: path.join(output, `${width}-compare.png`), fullPage: true });

  // Deselect down to 3 occupations and verify final table matches 3 columns
  const compare3Promise = page.waitForResponse(response => {
    if (!response.url().includes('/recommendations/compare') || response.status() !== 200) return false;
    const ids = (new URL(response.url()).searchParams.get('occupationIds') || '').split(',').filter(Boolean);
    return ids.length === 3;
  });
  await activate(page.locator('section[aria-label="Nghề đã chọn"] ul button').first(), touch);
  const compare3Body = await (await compare3Promise).json();
  assert.equal(compare3Body.length, 3);
  await visible(page.getByRole('heading', { name: 'Nghề đã chọn (3/4)', exact: true }));
  assert.equal(await page.locator('table thead th').count(), 4);

  // Network error + retry on compare
  await context.setOffline(true);
  await activate(page.getByRole('button', { name: 'So sánh chi tiết', exact: true }), touch);
  await visible(page.getByRole('alert').filter({ hasText: /Không thể kết nối/ }));
  await context.setOffline(false);
  const compareRetryPromise = page.waitForResponse(response => response.url().includes('/recommendations/compare') && response.status() === 200);
  await activate(page.getByRole('button', { name: 'Thử lại', exact: true }), touch);
  await compareRetryPromise;
  await visible(page.locator('table'));

  // 404 RESOURCE_NOT_FOUND with nonexistent occupation ID
  allowExpectedCompareErrors = true;
  const notFoundPromise = page.waitForResponse(response => response.url().includes('/recommendations/compare') && response.status() === 404);
  await page.goto(`${web}/recommendations/compare?ids=${requested2Ids[0]},999999`);
  await notFoundPromise;
  await visible(page.locator('section[aria-label="Kết quả so sánh nghề nghiệp"]').getByRole('alert'));
  allowExpectedCompareErrors = false;

  // Empty search in catalog
  await page.getByLabel('Tìm nghề nghiệp', { exact: true }).fill('no-such-occupation-' + randomUUID());
  await activate(page.getByRole('button', { name: 'Tìm kiếm', exact: true }), touch);
  await visible(page.getByText('Không tìm thấy nghề phù hợp với từ khóa.', { exact: true }));
  assert.ok(compareRequests.length >= 4, 'real compare API called across 2..4 selection transitions and retries');
  pass(`${width}: comparison 2-4 cap, rapid changes, reload, network retry, 404 and responsive verified`);

  await page.goto(`${web}/this-page-does-not-exist`);
  await visible(page.getByRole('heading', { name: 'Không tìm thấy trang bạn cần', exact: true }));
  await fits(page, `${width} 404`);
  await activate(page.getByRole('link', { name: 'Khám phá nghề', exact: true }).last(), touch);
  await page.waitForURL('**/occupations');
  pass(`${width}: friendly 404 recovers to occupations`);

  const retained = await context.request.post(`${api}/profile/saved-occupations/${occupation.occupationId}`, { headers });
  assert.equal(retained.status(), 200);
  await page.goto(`${web}/profile/saved`);
  await visible(page.getByRole('heading', { name: occupation.occupationTitle, exact: true }));
  await openNavigation();
  await activate(page.getByRole('button', { name: 'Đăng xuất', exact: true }), touch);
  const secondAccount = await createAccount(context, width);
  await login(page, secondAccount, touch);
  await page.goto(`${web}/profile/saved`);
  await visible(page.getByRole('heading', { name: 'Bạn chưa lưu nghề nào', exact: true }));
  pass(`${width}: account change resets saved data`);

  // 400 NO_SKILLS_DECLARED on fresh second account with no skills
  allowExpectedCompareErrors = true;
  const noSkillsPromise = page.waitForResponse(response => response.url().includes('/recommendations/compare') && response.status() === 400);
  await page.goto(`${web}/recommendations/compare?ids=${requested2Ids.join(',')}`);
  const noSkillsResp = await noSkillsPromise;
  const noSkillsJson = await noSkillsResp.json();
  assert.equal(noSkillsJson.error, 'NO_SKILLS_DECLARED');
  await visible(page.getByRole('button', { name: 'Khai báo kỹ năng trong hồ sơ', exact: true }));
  allowExpectedCompareErrors = false;
  pass(`${width}: compare handles 400 NO_SKILLS_DECLARED with CTA to profile`);
  assert.deepEqual(errors, [], 'Unexpected runtime or console errors');
  assert.deepEqual(warnings, [], 'Console warnings');
  assert.deepEqual(unexpectedHttpErrors, [], 'Unexpected failed HTTP responses');
  pass(`${width}: no unexpected console errors or warnings`);
  await context.close();
}

(async () => {
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    for (const width of [375, 768, 1366]) await run(width);
    await writeFile(path.join(output, 'results.json'), JSON.stringify({ checks, passed: checks.length, compareApi: 'integrated: FR-18 GET /recommendations/compare (W5-T1, MP-66/W6-T2)' }, null, 2));
    console.log(`Completed ${checks.length} checks. Compare API (FR-18) is integrated via MP-66/W6-T2.`);
  } catch (error) {
    for (const context of browser.contexts()) for (const page of context.pages()) {
      await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
      await writeFile(path.join(output, 'failure.txt'), await page.locator('body').innerText()).catch(() => {});
    }
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
