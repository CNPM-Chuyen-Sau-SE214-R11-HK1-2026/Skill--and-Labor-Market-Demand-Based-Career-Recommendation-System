"""Isolated import preview regression: all API calls are mocked; no database writes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
from playwright.sync_api import sync_playwright, expect

class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith('/assets/'):
            self.path = '/index.html'
        super().do_GET()
    def log_message(self, *_): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(App, directory=Path(__file__).resolve().parents[1] / 'dist'))
Thread(target=server.serve_forever, daemon=True).start()
submitted = []
def api(route):
    path = route.request.url.split('?')[0]
    data = {'content': [], 'totalElements': 0, 'totalPages': 0}
    if path.endswith('/occupations'):
        data = {'content': [{'id': 1, 'code': 'SOC-15-1252', 'title': 'Software engineer'}]}
    elif '/occupations/' in path:
        data = {'id': 1, 'code': 'SOC-15-1252', 'title': 'Software engineer'}
    elif path.endswith('/lmi/import'):
        submitted.append(route.request.post_data_json['items'])
        data = {'totalRecordsProcessed': 500, 'recordsInserted': 500, 'recordsUpdated': 0, 'timestamp': '2026-12-21T00:00:00Z'}
    route.fulfill(status=200, headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}, json=data)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    context.add_init_script("localStorage.setItem('token','test.' + btoa(JSON.stringify({exp:4102444800})) + '.fixture'); localStorage.setItem('user',JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'Test',email:'test@example.test'}));")
    context.route('**/api/**', api)
    page = context.new_page()
    page.set_default_timeout(7000)
    page.goto(f'http://127.0.0.1:{server.server_port}/admin/lmi?tab=import')
    batch = [dict(occupationCode='SOC-15-1252', region=f'R{i}', snapshotDate='2026-11-01', demandScore=80.25, growthRatePct=-2.5, openJobPostingsCount=0, competitiveIndex=None) for i in range(500)]
    textarea = page.locator('textarea')
    def validate(items):
        textarea.fill(json.dumps({'items': items}))
        textarea.locator('xpath=ancestor::form').locator('button[type=submit]').click()
        
        try: expect(page.locator('tbody tr')).to_have_count(20)
        except Exception:
            print(page.locator('body').inner_text().encode('ascii', 'backslashreplace').decode())
            raise
    validate(batch)
    table = page.locator('table')
    expect(table.locator('th')).to_have_count(7)
    assert table.locator('tbody tr').first.inner_text().find('80.25') >= 0
    assert '-2.5' in table.locator('tbody tr').first.inner_text()
    assert '0' in table.locator('tbody tr').first.inner_text()
    pager = page.locator('nav').last
    pager.locator('button').last.click()
    expect(table.locator('tbody tr').first).to_contain_text('R20')
    for size in [10, 50, 100, 20]:
        pager.locator('select').select_option(str(size))
        expect(table.locator('tbody tr')).to_have_count(size)
        expect(table.locator('tbody tr').first).to_contain_text('R0')
    viewport = table.locator('..')
    for width in [1440, 1280, 768, 390]:
        page.set_viewport_size({'width': width, 'height': 1000})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), width
        assert viewport.evaluate('(e) => e.clientHeight <= 480 && e.scrollHeight > e.clientHeight')
        assert table.locator('th').first.evaluate('(e) => getComputedStyle(e).position') == 'sticky'
        viewport.evaluate('(e) => { e.scrollTop = 100; e.scrollLeft = e.scrollWidth; }')
        assert table.locator('th').last.bounding_box()['x'] < width
        Path('artifacts/lmi-preview').mkdir(parents=True, exist_ok=True)
        viewport.scroll_into_view_if_needed()
        page.screenshot(path=f'artifacts/lmi-preview/{width}.png')
    # ID-only and mixed batches preserve the ID column.
    for items in [[{k:v for k,v in dict(batch[0], occupationId=1).items() if k != 'occupationCode'}] * 500,
                  [dict(batch[0], occupationId=1)] + batch[1:]]:
        validate(items)
        expect(table.locator('th')).to_have_count(8)
    # CSV follows the same validation/pagination flow.
    csv = 'occupationCode,region,snapshotDate,demandScore,growthRatePct,openJobPostingsCount,competitiveIndex\n' + ''.join(f'SOC-15-1252,R{i},2026-11-01,80.25,-2.5,0,\n' for i in range(500))
    page.locator('input[type=file]').set_input_files({'name':'batch.csv','mimeType':'text/csv','buffer':csv.encode()})
    textarea.locator('xpath=ancestor::form').locator('button[type=submit]').click()
    expect(table.locator('tbody tr')).to_have_count(20)
    expect(table.locator('th')).to_have_count(7)
    # Submit from a later page: payload must still contain all 500 rows.
    pager.locator('button').last.click()
    page.locator('section').filter(has=table).locator('button').last.click()
    page.locator('dialog button').last.click()
    page.wait_for_timeout(300)
    assert len(submitted) == 1 and len(submitted[0]) == 500
    assert submitted[0][0]['growthRatePct'] == -2.5
    assert submitted[0][0]['demandScore'] == 80.25
    assert submitted[0][0]['openJobPostingsCount'] == 0
    browser.close()
server.shutdown()
print('PASS: 500 JSON/CSV, pagination, full payload, ID visibility, numeric precision, four responsive widths, sticky scroll')

