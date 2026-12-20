"""Nghiệm thu giao diện từ production build với API giả lập."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright, expect


class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlparse(self.path).path == '/admin/data-sync':
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *_args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(
    App, directory=Path(__file__).resolve().parents[1] / 'dist'))
Thread(target=server.serve_forever, daemon=True).start()
requests = []
reviewed = False
review_mapping = None
published = None


def api(route):
    global reviewed, published, review_mapping
    request = route.request
    path = urlparse(request.url).path
    headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
               'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'}
    if request.method == 'OPTIONS':
        route.fulfill(status=204, headers=headers)
    elif path.endswith('/runs'):
        requests.append(request.post_data_json)
        route.fulfill(status=202, headers=headers)
    elif path.endswith('/review'):
        requests.append(request.post_data_json)
        reviewed = True
        review_mapping = request.post_data_json
        route.fulfill(status=204, headers=headers)
    elif path.endswith('/occupations'):
        route.fulfill(headers=headers, json={'content': [{'id': 7, 'code': '11-1011.00', 'title': 'Chief Executives'}],
                      'pageNumber': 0, 'pageSize': 10, 'totalElements': 1, 'totalPages': 1, 'last': True})
    elif path.endswith('/observations/page'):
        params = parse_qs(urlparse(request.url).query)
        if params.get('q') == ['không có']:
            route.fulfill(headers=headers, json={'items': [], 'nextBefore': None})
            return
        second = 'before' in params
        approved = params.get('status') == ['APPROVED']
        items = [] if reviewed != approved else [{
            'id': 1, 'provider': 'ONET', 'kind': 'OCCUPATION', 'run_id': 9,
            'source_url': 'https://www.onetcenter.org/database.html', 'source_version': '30.3',
            'external_id': '11-1012.00' if second else '11-1011.00', 'collected_at': '2026-12-20T00:00:00Z',
            'observed_on': None, 'region': None, 'occupation_id': review_mapping.get('occupationId') if approved and review_mapping else None, 'skill_id': None,
            'payload': '{"title":"Chief Executives"}', 'growth_rate_pct': None,
        }]
        route.fulfill(headers=headers, json={'items': items, 'nextBefore': None if second or reviewed else 1})
    elif path.endswith('/publications/preview'):
        requests.append(request.post_data_json)
        route.fulfill(headers=headers, json={'enabled': True, 'token': 'fixture', 'inserted': 1, 'updated': 0,
                      'unchanged': 0, 'conflicting': 0, 'rejected': 0, 'items': []})
    elif path.endswith('/publications/51/rollback'):
        published['rolled_back_at'] = '2026-12-20T01:00:00Z'
        route.fulfill(status=204, headers=headers)
    elif path.endswith('/publications'):
        if request.method == 'POST':
            requests.append(request.post_data_json)
            published = {'id': 51, 'evidence': 'Bằng chứng kiểm thử', 'actor_label': 'QA',
                         'published_at': '2026-12-20T00:00:00Z', 'item_count': 1, 'rolled_back_at': None}
            route.fulfill(headers=headers, json={'id': 51})
        else:
            route.fulfill(headers=headers, json=[published] if published else [])
    elif path.endswith('/observations/summary'):
        route.fulfill(headers=headers, json={'total': 1, 'pending': int(not reviewed), 'approved': int(reviewed), 'rejected': 0, 'published': int(published is not None)})
    elif path.endswith('/data-sync'):
        route.fulfill(headers=headers, json={'enabled': True, 'busy': False, 'cron': '-', 'nextRun': None,
                      'providers': [{'name': 'ONET', 'enabled': True, 'priority': 10,
                                     'status': 'UNVERIFIED', 'lastSuccess': None}], 'runs': []})
    else:
        route.fulfill(status=204, headers=headers)


try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={'width': 1440, 'height': 900})
        context.add_init_script("""localStorage.setItem('token','mock-token-sync-test');
            localStorage.setItem('user', JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'Kiểm thử',email:'sync@example.test'}));""")
        context.route('**/api/**', api)
        page = context.new_page()
        page.set_default_timeout(8000)
        page.goto(f'http://127.0.0.1:{server.server_port}/admin/data-sync')
        expect(page.get_by_role('heading', name='Nguồn & đồng bộ dữ liệu')).to_be_visible()
        for width in [1440, 768, 390]:
            page.set_viewport_size({'width': width, 'height': 900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), width
        page.get_by_role('button', name='Đồng bộ', exact=True).click()
        expect(page.get_by_text('Đã gửi yêu cầu đồng bộ', exact=False)).to_be_visible()
        assert requests[-1] == {'provider': 'ONET'}
        page.get_by_label('Nguồn', exact=True).select_option('ONET')
        page.get_by_label('Loại dữ liệu').select_option('OCCUPATION')
        search = page.get_by_label('Mã định danh hoặc tên')
        search.fill('không có')
        search.press('Enter')
        expect(page.get_by_text('Chưa có bản ghi phù hợp.')).to_be_visible()
        page.get_by_role('button', name='Xóa bộ lọc').click()
        page.locator('summary').filter(has_text='11-1011.00').click()
        source_checkbox = page.get_by_role('checkbox', name='Chọn quan sát 1')
        source_checkbox.check()
        expect(page.get_by_role('button', name='Từ chối đã chọn (1)')).to_be_enabled()
        expect(page.get_by_role('button', name='Duyệt theo ánh xạ đã xác nhận (0)')).to_be_disabled()
        source_checkbox.uncheck()
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').fill('Chief')
        expect(page.get_by_role('option', name='Chief Executives · 11-1011.00')).to_be_visible()
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').press('ArrowDown')
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').press('Enter')
        expect(page.get_by_role('button', name='Duyệt theo ánh xạ đã xác nhận (0)')).to_be_disabled()
        page.get_by_role('button', name='Trang tiếp').click()
        expect(page.locator('summary').filter(has_text='11-1012.00')).to_be_visible()
        expect(page.get_by_role('button', name='Duyệt theo ánh xạ đã xác nhận (0)')).to_be_disabled()
        page.get_by_role('button', name='Trang trước').click()
        page.locator('summary').filter(has_text='11-1011.00').click()
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').fill('Chief')
        expect(page.get_by_role('option', name='Chief Executives · 11-1011.00')).to_be_visible()
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').press('ArrowDown')
        page.get_by_role('combobox', name='Nghề nghiệp nội bộ').press('Enter')
        page.get_by_role('button', name='Duyệt dữ liệu nguồn').click()
        expect(page.get_by_text('Đã duyệt bản ghi 1')).to_be_visible()
        expect(page.get_by_text('Chưa có bản ghi phù hợp.')).to_be_visible()
        assert requests[-1] == {'approved': True, 'occupationId': 7}
        page.get_by_label('Quyết định').select_option('APPROVED')
        page.locator('summary').filter(has_text='11-1011.00').click()
        selected = page.get_by_role('checkbox', name='Xác nhận ánh xạ quan sát 1')
        selected.check()
        preview = page.get_by_role('button', name='Xem trước 1 bản ghi')
        preview.click()
        evidence = page.get_by_label('Bằng chứng đối chiếu')
        expect(evidence).to_be_visible()
        selected.uncheck()
        selected.check()
        expect(evidence).to_have_count(0)
        preview.click()
        evidence.fill('Bằng chứng đối chiếu kiểm thử')
        page.get_by_role('button', name='Xác nhận xuất bản').click()
        expect(page.get_by_text('Đã xuất bản lượt 51')).to_be_visible()
        assert requests[-1]['ids'] == [1]
        page.get_by_role('button', name='Hoàn tác lượt 51').click()
        page.get_by_role('button', name='Xác nhận hoàn tác').click()
        expect(page.get_by_text('Đã hoàn tác lượt 51', exact=True)).to_be_visible()
        browser.close()
finally:
    server.shutdown()
print('PASS: Chromium 1440, 768, 390, tìm kiếm, phân trang, lựa chọn, duyệt và làm mới')
