"""Nghiệm thu giao diện từ production build với API giả lập."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse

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


def api(route):
    global reviewed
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
        route.fulfill(status=204, headers=headers)
    elif path.endswith('/observations'):
        route.fulfill(headers=headers, json=[] if reviewed else [{
            'id': 1, 'provider': 'ONET', 'kind': 'OCCUPATION', 'run_id': 9,
            'source_url': 'https://www.onetcenter.org/database.html', 'source_version': '30.3',
            'external_id': '11-1011.00', 'collected_at': '2026-12-20T00:00:00Z',
            'observed_on': None, 'region': None, 'occupation_id': None, 'skill_id': None,
            'payload': '{"title":"Chief Executives"}', 'growth_rate_pct': None,
        }])
    elif path.endswith('/publications'):
        route.fulfill(headers=headers, json=[])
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
        page.get_by_text('11-1011.00', exact=False).click()
        page.get_by_label('ID nghề nội bộ').fill('7')
        page.get_by_role('button', name='Duyệt dữ liệu nguồn').click()
        expect(page.get_by_text('Đã duyệt bản ghi 1')).to_be_visible()
        expect(page.get_by_text('Chưa có bản ghi phù hợp.')).to_be_visible()
        assert requests[-1] == {'approved': True, 'occupationId': 7}
        browser.close()
finally:
    server.shutdown()
print('PASS: Chromium 1440, 768, 390, manual run, mapping approval and refresh')
