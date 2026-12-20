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
    context = browser.new_context(viewport={'width': 1440, 'height': 960}, accept_downloads=True)
    context.add_init_script('localStorage.setItem("token",' + json.dumps(session['accessToken'])
                            + ');localStorage.setItem("user",' + json.dumps(json.dumps(session['user'])) + ');')
    page = context.new_page()

    def layouts(key):
        for width in (1440, 768, 390):
            page.set_viewport_size({'width': width, 'height': 960})
            page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), (key, width)
            if width == 1440 or key == 'uc30-phan-tich':
                page.screenshot(path=output / f'{key}-{width}.png', full_page=True)
        page.set_viewport_size({'width': 1440, 'height': 960})

    page.goto(web + '/admin/taxonomy')
    page.get_by_role('button', name='Thêm nghề nghiệp').click()
    dialog = page.get_by_role('dialog')
    dialog.get_by_label('Mã', exact=True).fill('UC26-BROWSER')
    dialog.get_by_label('Tên', exact=True).fill('Nghề thử nghiệm nghiệm thu UC-26')
    dialog.get_by_role('button', name='Lưu', exact=True).click()
    expect(page.get_by_text('Đã tạo nghề nghiệp', exact=False)).to_be_visible()
    page.get_by_label('Tìm kiếm').fill('UC26-BROWSER')
    expect(page.get_by_role('cell', name='UC26-BROWSER', exact=True)).to_be_visible()
    layouts('uc26-danh-muc')
    fixture = int(sql("select id from occupations where code='UC26-BROWSER'"))
    status(request.delete(f'{api}/admin/occupations/{fixture}', headers=admin), 204)
    status(request.delete(f'{api}/admin/occupations/{occupation}', headers=admin), 409)

    today = datetime.now(timezone(timedelta(hours=7))).date().isoformat()
    data = {'items': [{'occupationId': job, 'region': region, 'snapshotDate': today,
                       'demandScore': score, 'openJobPostingsCount': postings}
                      for job, region, score, postings in ((occupation, 'UC27_TEST_A', 80, 24),
                          (occupation, 'UC27_TEST_B', 66, 16), (other, 'UC27_TEST_B', 71, 28))]}
    page.goto(web + '/admin/lmi?tab=import')
    invalid = {'items': [dict(data['items'][0], occupationId=99999999)]}
    page.get_by_label('Nội dung JSON').fill(json.dumps(invalid))
    page.get_by_role('button', name='Kiểm tra và xem trước').click()
    expect(page.get_by_role('alert')).to_contain_text('Không tìm thấy nghề nghiệp')
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_have_count(0)
    page.get_by_label('Nội dung JSON').fill(json.dumps(data))
    page.get_by_role('button', name='Kiểm tra và xem trước').click()
    expect(page.get_by_role('region', name='Bảng xem trước LMI')).to_be_visible()
    assert sql("select count(*) from market_demand_indicators where region like 'UC27_TEST_%'") == '0'
    layouts('uc27-xem-truoc')
    page.get_by_role('button', name='Xác nhận nhập 3 bản ghi').click()
    page.get_by_role('dialog').get_by_role('button', name='Xác nhận', exact=True).click()
    expect(page.get_by_text('Đã nhập lô LMI từ JSON', exact=True)).to_be_visible()
    assert sql("select count(*) from market_demand_indicators where region like 'UC27_TEST_%'") == '3'
    page.goto(web + '/admin/lmi?tab=history')
    expect(page.get_by_text('Không có sự kiện phù hợp')).to_have_count(0)
    expect(page.get_by_text('Nhập lô dữ liệu thị trường', exact=True).first).to_be_visible()

    stats = status(request.get(api + '/admin/stats', headers=admin), 200)
    assert stats['totalSavedOccupations'] == int(sql('select count(*) from saved_occupations'))
    status(request.get(api + '/admin/stats', headers=candidate), 403)
    page.goto(web + '/admin')
    section = page.locator('section[aria-labelledby="lmi-heading"]')
    picker = section.get_by_role('combobox', name='Tìm và chọn nghề')
    picker.fill('SOC-15-1252')
    section.get_by_role('option', name='SOC-15-1252', exact=False).first.click()
    section.locator('label').filter(has_text=re.compile(r'^Khu vực')).locator('select').select_option('UC27_TEST_A')
    expect(section.get_by_role('button', name='Xuất CSV (1 bản ghi)')).to_be_visible()
    section.get_by_label('Chế độ phân tích').select_option('region')
    section.get_by_label('Thêm khu vực').select_option('UC27_TEST_B')
    export = section.get_by_role('button', name='Xuất CSV (2 bản ghi)')
    expect(export).to_be_visible()
    expect(section.get_by_text('Δ với chuỗi chính -14', exact=False)).to_be_visible()
    section.get_by_role('button', name='Cột', exact=True).click()
    layouts('uc30-phan-tich')
    with page.expect_download() as download:
        export.click()
    records = list(csv.DictReader(io.StringIO(download.value.path().read_text(encoding='utf-8-sig'))))
    assert {row['Khu vực']: row['Điểm nhu cầu (/100)'] for row in records} == {'UC27_TEST_A': '80', 'UC27_TEST_B': '66'}
    assert all(row['Ngày thống kê'] == today and 'Nhập thủ công' in row['Nguồn và phạm vi'] for row in records)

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
    layouts('uc31-nhat-ky')
    context.close()
    print('PASS · UC-26/27/30/31 qua Chromium thật ở 1440/768/390, đối chiếu PostgreSQL và CSV')
