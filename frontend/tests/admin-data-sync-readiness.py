"""Readiness UI fixture: every API request is intercepted; no live services used."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect


class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith('/assets/'):
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(
    App, directory=Path(__file__).resolve().parents[1] / 'dist'))
Thread(target=server.serve_forever, daemon=True).start()
state = dict(enabled=False, busy=False, cron='0 0 3 * * *', nextRun=None,
             schedule=dict(enabled=True, expression='0 0 3 * * *'),
             providers=[dict(name='ONET', enabled=False, priority=10, status='DISABLED', lastSuccess=None)], runs=[])
saved = []


def api(route):
    path = urlparse(route.request.url).path
    headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
               'Access-Control-Allow-Methods': '*'}
    status, data = 200, {}
    if route.request.method == 'OPTIONS':
        status = 204
    elif path.endswith('/data-sync'):
        data = state
    elif path.endswith('/observations/summary'):
        data = dict(total=12, pending=2, approved=10, rejected=0, published=8)
    elif path.endswith('/observations/page'):
        data = dict(items=[], nextBefore=None)
    elif path.endswith('/publications'):
        data = []
    elif path.endswith('/schedule'):
        body = route.request.post_data_json
        saved.append(body)
        if body['expression'] == 'invalid':
            status, data = 400, dict(message='Cần cron sáu trường hợp lệ, với trường giây bằng 0.')
        else:
            state['schedule'] = body
    elif path.endswith('/runs'):
        raise AssertionError('Readiness test must not trigger collection')
    route.fulfill(status=status, headers=headers, json=data)


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={'width': 1440, 'height': 1000})
        context.add_init_script("localStorage.setItem('token','test.'+btoa(JSON.stringify({exp:4102444800}))+'.fixture');localStorage.setItem('user',JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'QA',email:'qa@example.test'}));")
        context.route('**/api/**', api)
        page = context.new_page()
        page.set_default_timeout(7000)
        page.goto(f'http://127.0.0.1:{server.server_port}/admin/data-sync')
        sync = page.get_by_role('button', name='Đồng bộ', exact=True)
        expect(sync).to_be_disabled()
        expect(page.get_by_text('Đồng bộ toàn hệ thống đang tắt', exact=False).first).to_be_visible()
        expect(page.get_by_text('Đã từng xuất bản', exact=True)).to_be_visible()
        expect(page.get_by_text('Đã từng xuất bản gồm cả quan sát', exact=False).first).to_be_visible()
        expect(page.get_by_text('Hằng ngày lúc 03:00', exact=False).first).to_be_visible()
        expect(page.locator('code').filter(has_text='0 0 3 * * *')).to_be_visible()
        page.get_by_role('button', name='Lưu lịch', exact=True).click()
        expect(page.get_by_text('Lưu lịch không bật công tắc tổng', exact=False).first).to_be_visible()
        assert saved[-1] == dict(enabled=True, expression='0 0 3 * * *')
        state['enabled'] = True
        page.get_by_role('button', name='Làm mới', exact=True).click()
        expect(page.get_by_text('chưa có nguồn khả dụng', exact=False).first).to_be_visible()
        expect(sync).to_be_disabled()
        expect(page.get_by_text('Nguồn chưa được bật', exact=False).first).to_be_visible()
        state['providers'][0].update(enabled=True, status='UNVERIFIED')
        state['nextRun'] = '2026-12-22T00:00:00Z'
        page.get_by_role('button', name='Làm mới', exact=True).click()
        expect(sync).to_be_enabled()
        expect(page.get_by_text('Lịch có hiệu lực.', exact=False).first).to_be_visible()
        state['busy'] = True
        page.get_by_role('button', name='Làm mới', exact=True).click()
        expect(sync).to_be_disabled()
        expect(page.get_by_text('Đang có lượt đồng bộ;', exact=False).first).to_be_visible()
        state['busy'] = False
        page.get_by_role('button', name='Làm mới', exact=True).click()
        page.get_by_role('textbox', name='Lịch cron theo giờ Việt Nam').fill('invalid')
        page.get_by_role('button', name='Lưu lịch', exact=True).click()
        expect(page.get_by_role('alert')).to_contain_text('Cần cron sáu trường hợp lệ')
        assert saved[-1]['expression'] == 'invalid'
        assert state['schedule']['expression'] == '0 0 3 * * *'
        for width in (1440, 1280, 768, 390):
            page.set_viewport_size(dict(width=width, height=1000))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), width
        browser.close()
finally:
    server.shutdown()
print('PASS readiness: global/provider flags, available provider, busy, saved inactive schedule, cron error, historical KPI, 4 widths')
