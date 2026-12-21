"""Isolated creation/follow-up fixture. All APIs mocked; no demo database access."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from admin_select import choose

class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith('/assets/'): self.path = '/index.html'
        super().do_GET()
    def log_message(self, *_): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(App, directory=Path(__file__).resolve().parents[1] / 'dist'))
Thread(target=server.serve_forever, daemon=True).start()
created, mappings, imports = [], [], []
skills = [dict(id=1, code='PY', name='Python'), dict(id=2, code='SQL', name='SQL')]

def api(route):
    path = urlparse(route.request.url).path
    method = route.request.method
    headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}
    data = {}
    if method == 'OPTIONS':
        route.fulfill(status=204, headers=headers); return
    if path.endswith('/admin/occupations') and method == 'POST':
        created.append(route.request.post_data_json); data = dict(created[-1], id=901)
    elif path.endswith('/occupations/901/skills'):
        if method == 'POST':
            body = route.request.post_data_json
            skill = next(s for s in skills if s['id'] == body['skillId'])
            mappings.append(dict(body, skillName=skill['name'], skillCode=skill['code']))
        data = mappings
    elif path.endswith('/skills'): data = skills
    elif path.endswith('/occupations/groups') or path.endswith('/occupation-groups'): data = []
    elif path.endswith('/lmi/import'):
        imports.append(route.request.post_data_json['items'])
        data = dict(totalRecordsProcessed=1, recordsInserted=1, recordsUpdated=0, timestamp='2026-12-21T00:00:00Z')
    elif path.endswith('/occupations/901'):
        data = dict(id=901,code='QA-FLOW',title='QA Career',groupName=None,description='QA',salaryRange=dict(min=15000000,max=30000000,currency='VND'),marketIndicators=None,
                    skills=[dict(skillId=m['skillId'],skillCode=m['skillCode'],skillName=m['skillName'],importanceType='ESSENTIAL' if m['isRequired'] else 'OPTIONAL',weight=m['importanceWeight']) for m in mappings])
    elif path.endswith('/lmi-history'): data = []
    elif path.endswith('/occupations'): data = dict(content=[],totalElements=0,totalPages=0,pageNumber=0,pageSize=10,last=True)
    route.fulfill(status=200,headers=headers,json=data)

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport=dict(width=1440,height=1000))
        context.add_init_script("localStorage.setItem('token','test.'+btoa(JSON.stringify({exp:4102444800}))+'.fixture');localStorage.setItem('user',JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'QA',email:'qa@example.test'}));")
        context.route('**/api/**',api)
        page = context.new_page(); page.set_default_timeout(7000)
        page.goto(f'http://127.0.0.1:{server.server_port}/admin/taxonomy')
        page.get_by_role('button',name='Thêm nghề nghiệp',exact=True).click()
        dialog = page.locator('dialog')
        dialog.get_by_label('Mã',exact=True).fill('QA-FLOW')
        dialog.get_by_label('Tên',exact=True).fill('QA Career')
        dialog.get_by_label('Lương trung bình mới vào nghề',exact=False).fill('15000000')
        dialog.get_by_label('Lương trung bình có kinh nghiệm',exact=False).fill('30000000')
        expect(dialog.get_by_text('15.000.000 VND/tháng',exact=False)).to_be_visible()
        dialog.locator('form').evaluate('(f)=>{f.requestSubmit();f.requestSubmit();}')
        follow = page.get_by_role('region',name='Các bước sau khi tạo nghề')
        expect(follow).to_be_visible()
        assert len(created)==1 and created[0]['entrySalaryAvg']==15000000
        follow.get_by_role('button',name='Gán kỹ năng',exact=True).click()
        for name,weight,required in [('Python','0.75',True),('SQL','0.5',False)]:
            choose(dialog,'Kỹ năng',name)
            dialog.get_by_label('Trọng số',exact=False).fill(weight)
            dialog.get_by_role('checkbox',name='Bắt buộc',exact=True).set_checked(required)
            dialog.locator('form').evaluate('(f)=>{f.requestSubmit();f.requestSubmit();}')
            expect(dialog.get_by_role('list',name='Kỹ năng đã gán').get_by_text(name,exact=True)).to_be_visible()
        assert len(mappings)==2
        dialog.get_by_role('button',name='Đóng',exact=True).click()
        follow.get_by_role('link',name='Xem chi tiết nghề').click()
        expect(page.get_by_text('15–30 triệu',exact=False)).to_be_visible()
        expect(page.get_by_text('1 bắt buộc · 1 tùy chọn',exact=True)).to_be_visible()
        expect(page.get_by_text('Chưa có lịch sử nhu cầu thị trường',exact=False)).to_be_visible()
        page.go_back()
        # Explicit navigation supplies only manual-form default; no JSON rows are generated.
        page.goto(f'http://127.0.0.1:{server.server_port}/admin/lmi?tab=import&occupationCode=QA-FLOW')
        expect(page.locator('textarea')).to_have_value('')
        page.locator('details').first.locator('summary').click()
        manual = page.locator('details').first
        expect(manual.locator('input[name=occupationCode]')).to_have_value('QA-FLOW')
        manual.locator('input[name=region]').fill('Đà Nẵng')
        manual.locator('input[name=snapshotDate]').fill('2026-12-21')
        manual.locator('input[name=demandScore]').fill('0')
        manual.get_by_role('button',name='Thêm vào lô').click()
        page.locator('textarea').locator('xpath=ancestor::form').locator('button[type=submit]').click()
        expect(page.locator('tbody tr')).to_have_count(1)
        expect(page.locator('tbody tr')).to_contain_text('Đà Nẵng')
        page.get_by_role('button',name='Xác nhận nhập 1 bản ghi',exact=True).click()
        page.locator('dialog button').last.evaluate('(b)=>{b.click();b.click();}')
        page.wait_for_timeout(200)
        assert len(imports)==1 and imports[0][0]['region']=='DANANG' and imports[0][0]['demandScore']==0
        assert len(created)==1
        browser.close()
finally: server.shutdown()
print('PASS isolated creation, salary units, required/optional mappings, detail, manual DANANG import, repeated-submit guards')
