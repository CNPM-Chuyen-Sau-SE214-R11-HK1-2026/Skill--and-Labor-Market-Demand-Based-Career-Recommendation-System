"""Nghiệm thu UC-26/27/30/31 qua ứng dụng thật trên cơ sở dữ liệu dành riêng cho pilot."""
import csv
import io
import json
import re
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect


def verify_admin_flows(browser, session, web, api, request, admin, candidate,
                       occupation, other, publication, sql, output, status):
    output.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 960}, accept_downloads=True,
                                  timezone_id='America/Los_Angeles')
    context.add_init_script('localStorage.setItem("token",' + json.dumps(session['accessToken'])
                            + ');localStorage.setItem("user",' + json.dumps(json.dumps(session['user'])) + ');')
    page = context.new_page()

    def layouts(key, table_name=None):
        for width in (1440, 1280, 768, 390):
            page.set_viewport_size({'width': width, 'height': 960})
            page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), (key, width)
            if table_name and width <= 768:
                table = page.get_by_role('region', name=table_name, exact=False)
                expect(table).to_have_attribute('tabindex', '0')
                assert table.evaluate('(el) => el.scrollWidth > el.clientWidth'), (key, width)
                table.focus()
                table.press('ArrowRight')
                page.wait_for_function('(el) => el.scrollLeft > 0', arg=table.element_handle())
                table.evaluate('(el) => { el.scrollLeft = 0; el.blur(); }')
            if width == 1440 or key == 'uc30-phan-tich':
                page.screenshot(path=output / f'{key}-{width}.png', full_page=True)
        page.set_viewport_size({'width': 1440, 'height': 960})

    page.goto(web + '/admin/data-sync')
    cron = page.get_by_label(re.compile(r'L.ch cron'))
    schedule_button = page.get_by_role('button', name=re.compile(r'L.u l.ch'))
    cron.fill('* * * * * *')
    schedule_button.click()
    expect(page.get_by_role('alert').first).to_contain_text('cron')
    cron.fill('0 0 3 * * *')
    enabled = page.get_by_role('checkbox', name=re.compile(r'B.t l.ch t. .ng'))
    enabled.check()
    schedule_button.click()
    expect(page.get_by_role('status').filter(has_text='Đã lưu cấu hình lịch đồng bộ.')).to_be_visible()
    page.reload()
    expect(enabled).to_be_checked()
    expect(cron).to_have_value('0 0 3 * * *')
    assert sql("select enabled, expression from data_sync_schedule where id=1") == 't|0 0 3 * * *'
    layouts('uc27-lich-dong-bo')
    enabled.uncheck()
    schedule_button.click()
    expect(page.get_by_role('status').filter(has_text='Đã lưu cấu hình lịch đồng bộ.')).to_be_visible()
    assert sql("select enabled, next_run is null from data_sync_schedule where id=1") == 'f|t'

    page.goto(web + '/admin/taxonomy')
    page.get_by_role('button', name='Thêm nghề nghiệp').click()
    dialog = page.get_by_role('dialog')
    dialog.get_by_label('Mã', exact=True).fill('UC26-BROWSER')
    dialog.get_by_label('Tên', exact=True).fill('Nghề thử nghiệm nghiệm thu UC-26')
    dialog.get_by_role('button', name='Lưu', exact=True).click()
    expect(page.get_by_text('Đã tạo nghề nghiệp', exact=False)).to_be_visible()
    page.get_by_label('Tìm kiếm').fill('UC26-BROWSER')
    expect(page.get_by_role('cell', name='UC26-BROWSER', exact=True)).to_be_visible()
    page.get_by_role('row').filter(has_text='UC26-BROWSER').get_by_role('button', name='Gán kỹ năng').click()
    checkbox = dialog.get_by_role('checkbox', name='Bắt buộc')
    label = checkbox.locator('..')
    for width in (1440, 768, 390):
        page.set_viewport_size({'width': width, 'height': 960})
        expect(checkbox).to_be_visible()
        assert label.evaluate("""el => {
            const box = el.firstElementChild.getBoundingClientRect();
            const text = document.createRange();
            text.selectNode(el.lastChild);
            const caption = text.getBoundingClientRect();
            return caption.left >= box.right && Math.abs(caption.top + caption.height / 2 - box.top - box.height / 2) < 3;
        }"""), width
        label.click(position={'x': 45, 'y': 16})
        expect(checkbox).not_to_be_checked()
        checkbox.focus()
        checkbox.press('Space')
        expect(checkbox).to_be_checked()
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    page.set_viewport_size({'width': 1440, 'height': 960})
    sync_icon = page.get_by_role('link', name='Nguồn & đồng bộ dữ liệu').locator('svg path')
    assert sync_icon.get_attribute('d') != page.get_by_role('link', name='Danh mục nghề & kỹ năng').locator('svg path').get_attribute('d')
    layouts('uc26-danh-muc')
    fixture = int(sql("select id from occupations where code='UC26-BROWSER'"))
    status(request.delete(f'{api}/admin/occupations/{fixture}', headers=admin), 204)
    status(request.delete(f'{api}/admin/occupations/{occupation}', headers=admin), 409)

    current_date = datetime.now(timezone(timedelta(hours=7))).date()
    today = current_date.isoformat()
    previous = (current_date - timedelta(days=30)).isoformat()
    data = {'items': [{'occupationId': job, 'region': region, 'snapshotDate': date,
                       'demandScore': score, 'openJobPostingsCount': postings}
                      for job, region, date, score, postings in (
                          (occupation, 'UC27_TEST_A', today, 80, 24), (occupation, 'UC27_TEST_A', previous, 68, 19),
                          (occupation, 'UC27_TEST_B', today, 66, 16), (occupation, 'UC27_TEST_B', previous, 70, 20),
                          (other, 'UC27_TEST_B', today, 71, 28))]}
    page.goto(web + '/admin/lmi?tab=import')
    manual = page.locator('details').filter(has_text='Nhập từng bản ghi')
    manual.locator('summary').click()
    manual.get_by_label('Mã nghề').fill('SOC-15-1252')
    manual.get_by_label('Khu vực').fill('UC27_TEST_A')
    manual.get_by_label('Ngày thống kê').fill(today)
    manual.get_by_label('Điểm nhu cầu').fill('80')
    manual.get_by_role('button', name='Thêm vào lô').click()
    page.get_by_role('button', name='Kiểm tra và xem trước').click()
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_contain_text('SOC-15-1252')
    assert sql("select count(*) from market_demand_indicators where region='UC27_TEST_A'") == '0'
    invalid = {'items': [dict(data['items'][0], occupationId=99999999)]}
    page.get_by_label('Nội dung JSON').fill(json.dumps(invalid))
    page.get_by_role('button', name='Kiểm tra và xem trước').click()
    expect(page.get_by_role('alert')).to_contain_text('Không tìm thấy nghề nghiệp')
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_have_count(0)
    csv_fields = ['occupationId', 'region', 'snapshotDate', 'demandScore', 'openJobPostingsCount']
    csv_rows = [','.join(csv_fields)] + [','.join(str(row[key]) for key in csv_fields) for row in data['items']]
    page.locator('input[type=file]').set_input_files({
        'name': 'qa-lmi.csv', 'mimeType': 'text/csv', 'buffer': '\r\n'.join(csv_rows).encode(),
    })
    page.get_by_role('button', name='Kiểm tra và xem trước').click()
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_be_visible()
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_contain_text('SOC-15-1252')
    assert sql("select count(*) from market_demand_indicators where region like 'UC27_TEST_%'") == '0'
    layouts('uc27-xem-truoc')
    page.get_by_role('button', name='Xác nhận nhập 5 bản ghi').click()
    page.get_by_role('dialog').get_by_role('button', name='Xác nhận', exact=True).click()
    expect(page.get_by_text('Đã nhập lô LMI “qa-lmi.csv”', exact=True)).to_be_visible()
    assert sql("select count(*) from market_demand_indicators where region like 'UC27_TEST_%'") == '5'
    page.goto(web + '/admin/lmi?tab=history')
    expect(page.get_by_text('Không có sự kiện phù hợp')).to_have_count(0)
    expect(page.get_by_text('Nhập lô dữ liệu thị trường', exact=True).first).to_be_visible()

    stats = status(request.get(api + '/admin/stats', headers=admin), 200)
    assert stats['totalSavedOccupations'] == int(sql('select count(*) from saved_occupations'))
    status(request.get(api + '/admin/stats', headers=candidate), 403)
    status_route = '**/api/v1/admin/stats'
    waiting = []
    response_headers = {'Access-Control-Allow-Origin': web}
    def hold_stats(route):
        if route.request.method == 'OPTIONS':
            route.continue_()
        else:
            waiting.append(route)
    page.route(status_route, hold_stats)
    for response, content, message in (
        (503, {'message': 'Fixture: dịch vụ tạm lỗi'}, 'Không tải được số lượt lưu nghề'),
        (200, dict(stats, totalSavedOccupations=None), 'Chưa có số liệu nghề đã lưu'),
        (200, dict(stats, totalSavedOccupations=0), '0 lượt lưu nghề hiện có'),
    ):
        page.goto(web + '/admin')
        expect(page.get_by_text('Đang tải số lượt lưu nghề…', exact=False)).to_be_visible()
        for _ in range(80):
            if waiting:
                break
            page.wait_for_timeout(25)
        assert waiting, 'Dashboard chưa gửi yêu cầu thống kê cần giữ phản hồi.'
        waiting.pop().fulfill(status=response, json=content, headers=response_headers)
        expect(page.get_by_text(message, exact=False)).to_be_visible()
    page.unroute(status_route, hold_stats)
    page.goto(web + '/admin')
    section = page.locator('section[aria-labelledby="lmi-heading"]')
    picker = section.get_by_role('combobox', name='Tìm và chọn nghề')
    picker.fill('SOC-15-1252')
    section.get_by_role('option', name='SOC-15-1252', exact=False).first.click()
    section.locator('label').filter(has_text=re.compile(r'^Khu vực')).locator('select').select_option('UC27_TEST_A')
    expect(section.get_by_role('button', name='Xuất CSV (2 bản ghi)')).to_be_visible()
    section.get_by_label('Chế độ phân tích').select_option('region')
    section.get_by_label('Thêm khu vực').select_option('UC27_TEST_B')
    export = section.get_by_role('button', name='Xuất CSV (4 bản ghi)')
    expect(export).to_be_visible()
    expect(section.get_by_text('Δ với chuỗi chính -14', exact=False)).to_be_visible()
    section.get_by_role('button', name='Cột', exact=True).click()
    chart = section.locator('svg[aria-label="Điểm nhu cầu (/100)"]')
    earlier = chart.get_by_role('button', name=re.compile(r'· 68(?:\s|$)'))
    latest = chart.get_by_role('button', name=re.compile(r'· 80(?:\s|$)'))
    assert float(earlier.locator('rect').get_attribute('x')) < float(latest.locator('rect').get_attribute('x'))
    assert chart.locator('text').filter(has_text=re.compile(r'\b[0-9]{4}\b')).count() > 2
    earlier.focus()
    expect(section.locator('p[aria-live="polite"]')).to_contain_text('68')
    layouts('uc30-phan-tich', 'Bảng lịch sử nhu cầu')
    with page.expect_download() as download:
        export.click()
    records = list(csv.DictReader(io.StringIO(download.value.path().read_text(encoding='utf-8-sig'))))
    assert {(row['Khu vực'], row['Ngày thống kê']): row['Điểm nhu cầu (/100)'] for row in records} == {
        ('UC27_TEST_A', today): '80', ('UC27_TEST_A', previous): '68',
        ('UC27_TEST_B', today): '66', ('UC27_TEST_B', previous): '70'}
    audit_time = section.get_by_role('region', name='Bảng lịch sử nhu cầu', exact=False).locator('time').first
    rendered = audit_time.evaluate("""el => el.textContent === new Intl.DateTimeFormat('vi-VN',
        {dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date(el.dateTime))""")
    assert rendered
    assert all(datetime.fromisoformat(row['Cập nhật']).tzinfo is not None for row in records)
    assert all('SOC-15-1252' in row['Nghề / kỳ'] and 'Nhập thủ công' in row['Nguồn và phạm vi'] for row in records)

    audit = api + '/admin/audit-events'
    status(request.get(audit, headers=candidate), 403)
    status(request.get(audit + '?targetId=' + 'A' * 81, headers=admin), 400)
    result = status(request.get(audit, headers=admin, params={
        'action': 'DATA_PUBLICATION_CREATED', 'targetType': 'DATA_PUBLICATION', 'targetId': str(publication)
    }), 200)['content']
    assert len(result) == 1 and result[0]['targetId'] == str(publication)
    assert result[0]['actorLabel'] == session['user']['email']
    assert not {'password', 'passwordHash', 'token', 'apiKey'}.intersection(result[0].keys())
    page.goto(web + '/admin/audit')
    page.get_by_label('Hành động').select_option('DATA_PUBLICATION_CREATED')
    page.get_by_label('Loại đối tượng').select_option('DATA_PUBLICATION')
    page.get_by_label('Mã đối tượng').fill(str(publication))
    expect(page.get_by_text('1 sự kiện', exact=True)).to_be_visible()
    layouts('uc31-nhat-ky', 'Bảng nhật ký')
    context.close()
    print('PASS · UC-26/27/30/31 qua Chromium thật ở 1440/768/390, đối chiếu PostgreSQL và CSV')
