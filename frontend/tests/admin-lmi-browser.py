"""Kiểm tra giao diện từ bản build Vite với phản hồi API thử nghiệm."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse
import sys

from playwright.sync_api import sync_playwright, expect
from admin_select import choose, select_box

sys.stdout.reconfigure(encoding='utf-8')


class StaticApp(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/admin':
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *_args):
        pass


output = Path(sys.argv[1]).resolve()
output.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(
    StaticApp, directory=Path(__file__).resolve().parents[1] / 'dist'))
Thread(target=server.serve_forever, daemon=True).start()
occupations = [
    {'id': 1, 'code': 'SOC-15-1260', 'title': 'AI / Machine Learning Engineer / Kỹ sư trí tuệ nhân tạo'},
    {'id': 2, 'code': 'SOC-15-1252', 'title': 'Kỹ sư phần mềm'},
]
page_data = {'content': [], 'totalElements': 0, 'totalPages': 0}
attempts = {}


def response(route):
    url = urlparse(route.request.url)
    path = url.path
    status, data = 200, page_data
    if route.request.method == 'OPTIONS':
        status, data = 204, None
    elif path.endswith('/occupations'):
        data = {'content': occupations, 'totalElements': 2, 'totalPages': 1}
    elif path.endswith('lmi-regions') or path.endswith('/lmi/regions'):
        data = ['NATIONAL', 'HANOI', 'HCMC']
    elif path.endswith('lmi-history'):
        region = parse_qs(url.query)['region'][0]
        attempts[region] = attempts.get(region, 0) + 1
        if region == 'HANOI' and attempts[region] == 1:
            status, data = 503, {'message': 'Thử lỗi từng chuỗi'}
        else:
            data = [dict(snapshotDate=date, region=region, demandScore=score,
                         openJobPostingsCount=jobs, growthRatePct=growth, competitiveIndex=None)
                    for date, score, jobs, growth in [
                        ('2025-12-01', 90, 800, 0), ('2026-01-01', 95, 890, -2),
                        ('2026-08-01', 93.5, 828, None), ('2026-09-01', 95, 890, 0),
                        ('2026-10-01', 96.5, 952, 6.97)]]
    elif path.endswith('/stats'):
        data = dict.fromkeys(['totalUsers', 'totalProfiles', 'totalOccupations', 'totalSkills',
                              'totalLmiRecords', 'totalRecommendationLogs'], 1)
    elif path.endswith('/admin-summary'):
        data = {'activeUsers': 1}
    elif path.endswith('/analytics/recommendations'):
        data = {'loggedResults': 0, 'averageScore': None, 'topOccupations': [],
                'from': '2026-09-01T00:00:00Z', 'to': '2026-10-01T00:00:00Z'}
    elif path.endswith('/data-quality'):
        data = {'occupationsWithoutSkills': 0, 'occupationsWithoutLmi': 0, 'unusedSkills': 0,
                'generatedAt': '2026-10-01T00:00:00Z'}
    elif path.endswith('/lmi/ranking'):
        data = []
    headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
               'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'}
    if status == 204:
        route.fulfill(status=status, headers=headers)
    else:
        route.fulfill(status=status, headers=headers, json=data)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context(accept_downloads=True, viewport={'width': 1440, 'height': 1050})
    context.add_init_script("""localStorage.setItem('token','mock-token-ui-test');
        localStorage.setItem('user', JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'Kiểm thử',email:'ui@example.test'}));""")
    context.route('**/api/**', response)
    page = context.new_page()
    page.set_default_timeout(7000)
    page.goto(f'http://127.0.0.1:{server.server_port}/admin')
    section = page.locator('section[aria-labelledby="lmi-heading"]')
    choose(section, 'Khoảng thời gian', 'Tùy chỉnh')
    section.get_by_label('Từ ngày').fill('2026-01-01')
    section.get_by_label('Đến ngày').fill('2026-10-31')
    expect(section.get_by_role('strong').filter(has_text='96,5')).to_be_visible()
    expect(section.get_by_text('+6,97%', exact=False)).to_be_visible()
    for width in (1440, 1024, 768, 390):
        page.set_viewport_size({'width': width, 'height': 1050})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), width
        section.screenshot(path=output / f'lich-su-{width}.png')
    page.set_viewport_size({'width': 1440, 'height': 1050})
    section.get_by_role('button', name='Cột', exact=True).click()
    choose(section, 'Chỉ số', 'Tăng trưởng (%)')
    mark = section.get_by_role('button', name='-2%', exact=False).first
    mark.focus()
    mark.press('Enter')
    expect(section.locator('p[aria-live="polite"]')).to_contain_text('-2%')
    choose(section, 'Chế độ phân tích', 'So sánh nghề nghiệp')
    picker = section.get_by_role('combobox', name='Thêm nghề so sánh')
    picker.fill('Kỹ sư phần mềm')
    expect(section.get_by_role('option', name='Kỹ sư phần mềm · SOC-15-1252')).to_be_visible()
    picker.press('ArrowDown')
    picker.press('Enter')
    expect(section.get_by_role('checkbox', name='Kỹ sư phần mềm', exact=False)).to_be_visible()
    section.screenshot(path=output / 'so-sanh-nghe.png')
    choose(section, 'Chế độ phân tích', 'So sánh khu vực')
    choose(section, 'Thêm khu vực', 'Hà Nội')
    section.get_by_role('button', name='Thử lại', exact=True).click()
    expect(section.get_by_role('checkbox', name='Hà Nội', exact=False)).to_be_visible()
    section.screenshot(path=output / 'so-sanh-vung.png')
    choose(section, 'Chế độ phân tích', 'So sánh giai đoạn')
    expect(section.get_by_role('checkbox', name='Kỳ trước', exact=False)).to_be_visible()
    section.screenshot(path=output / 'so-sanh-ky.png')
    section.get_by_role('button', name='Ngày thống kê', exact=False).click()
    with page.expect_download() as download:
        section.get_by_role('button', name='Xuất CSV (5 bản ghi)').click()
    csv = download.value.path().read_text(encoding='utf-8-sig')
    assert '2025-12-01' in csv and '2026-10-01' in csv
    browser.close()
server.shutdown()
print('PASS · Chromium, 4 kích thước, 3 chế độ so sánh, retry, bàn phím và CSV')
