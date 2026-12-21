"""Pilot tren PostgreSQL co lap, API Spring va giao dien Vite that."""
import json
import hashlib
import os
import re
import secrets
import subprocess
import sys
import threading
import time
import zipfile
from functools import partial
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect
from admin_select import choose, select_box

ROOT = Path(__file__).resolve().parents[2]
BACKEND_PORT = int(os.environ.get('CAREERREC_PUBLICATION_TEST_PORT', '18087'))
BACKEND = f'http://127.0.0.1:{BACKEND_PORT}'
API = BACKEND + '/api/v1'
DATABASE = 'career_publication_browser_' + secrets.token_hex(4)
LIVE_TECHJOBS = '--techjobs' in sys.argv[3:]
REFERENCE_COUNT = 6
PILOT_OCCUPATION = 6
ALIASES = 'full stack developer|software developer'
ALIAS_HASH = hashlib.sha256(b'[full stack developer, software developer]').hexdigest()
SCOPE = (f'{PILOT_OCCUPATION}:hcm:{REFERENCE_COUNT}:7:{ALIAS_HASH}:Software Developer'
         if LIVE_TECHJOBS else 'fixture-software-developer:hcm:20')
PG = ['psql.exe', '-X', '-h', '127.0.0.1', '-p', '15487', '-U', 'sync_test']
ARCHIVE = Path(sys.argv[1])
LOG = Path(sys.argv[2])


def sql(statement):
    return subprocess.check_output(
        [*PG, '-d', DATABASE, '-Atq', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
        input=(statement + ';\n').encode('utf-8'),
        env={**os.environ, 'PGCLIENTENCODING': 'UTF8'},
    ).decode('utf-8').strip()


def quoted(value):
    return "'" + value.replace("'", "''") + "'"


def seed():
    with zipfile.ZipFile(ARCHIVE) as archive:
        def rows(name):
            return [line.split('\t') for line in archive.read('db_30_3_text/' + name).decode().splitlines()[1:]]
        occupation = next(row for row in rows('Occupation Data.txt') if row[0] == '15-1252.00')
        relation = next(row for row in rows('Essential Skills.txt') if row[:2] == ['15-1252.00', '2.A.1.a'] and row[3] == 'IM')
    assert relation[2] == 'Reading Comprehension' and relation[4] == '3.50' and relation[9] == 'N'
    occupation_id = int(sql("select id from occupations where code='SOC-15-1252'"))
    if LIVE_TECHJOBS:
        assert occupation_id == PILOT_OCCUPATION, 'Cấu hình pilot phải khớp ID nghề của cơ sở cô lập'
    skill_id = int(sql("insert into skills(code,name,skill_type) values('PILOT-READING','Đọc hiểu văn bản','SOFT') returning id"))
    onet = 'https://www.onetcenter.org/dl_files/database/db_30_3_text.zip'
    onet_run = int(sql("insert into data_sync_runs(provider,status,requested_by) values('ONET','SUCCESS','Pilot cô lập') returning id"))
    records = [
        (onet_run, 'ONET', 'OCCUPATION', onet, occupation[0], '30.3', 'null', 'null', 'null',
         {'title': occupation[1], 'description': occupation[2]}),
        (onet_run, 'ONET', 'SKILL', onet, relation[1], '30.3', 'null', 'null', 'null',
         {'name': relation[2]}),
        (onet_run, 'ONET', 'OCCUPATION_SKILL', onet, occupation[0] + ':' + relation[1], '30.3', 'null', 'null', 'null',
         {'occupationCode': occupation[0], 'skillCode': relation[1], 'importance': float(relation[4]), 'period': relation[11]}),
    ]
    if not LIVE_TECHJOBS:
        today = datetime.now(timezone(timedelta(hours=7))).date().isoformat()
        sample_run = int(sql("insert into data_sync_runs(provider,status,requested_by) values('TECHJOBS','SUCCESS','Fixture cô lập') returning id"))
        records.append((sample_run, 'TECHJOBS', 'SAMPLED_LMI', 'https://techjobs.vn/api/v1/jobs', SCOPE, today,
                        quoted(today), "'HCMC'", str(occupation_id), {'sampled': True, 'demandScore': 50,
                        'referenceCount': 20, 'openJobPostingsCount': 20, 'observationWindowDays': 7,
                        'providerResultCount': 20, 'matchedIdsDigest': 'a' * 64, 'fixture': True}))
    ids = []
    for run, provider, kind, source, external, version, date, region, mapped, data in records:
        values = [str(run), *map(quoted, [provider, kind, source, external, version]), date, region, mapped,
                  quoted(json.dumps(data, ensure_ascii=False)) + '::jsonb']
        ids.append(int(sql('insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,'
                           'observed_on,region,occupation_id,payload) values(' + ','.join(values) + ') returning id')))
    return occupation_id, skill_id, ids


class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlparse(self.path).path
        if path in ('/admin', '/login', '/profile', '/profile/saved') or path.startswith(('/admin/', '/recommendations')):
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *_args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(App, directory=ROOT / 'frontend/dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
web = f'http://127.0.0.1:{server.server_port}'
subprocess.run([*PG, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', 'create database ' + DATABASE],
               check=True, capture_output=True)
env = {**os.environ, 'SPRING_DATASOURCE_URL': 'jdbc:postgresql://127.0.0.1:15487/' + DATABASE,
       'POSTGRES_USER': 'sync_test', 'POSTGRES_PASSWORD': 'fixture-only',
       'JWT_SECRET': secrets.token_hex(32), 'BACKEND_PORT': str(BACKEND_PORT), 'SERVER_ADDRESS': '127.0.0.1',
       'CORS_ALLOWED_ORIGINS': web, 'CAREERREC_DATA_SYNC_ENABLED': 'false',
       'CAREERREC_DATA_PUBLICATION_ENABLED': 'true', 'CAREERREC_DATA_SAMPLE_PUBLICATION_ENABLED': 'true',
       'CAREERREC_DATA_VERIFIED_SAMPLE_SCOPE': SCOPE, 'CAREERREC_RECOMMENDATION_SAMPLE_ENABLED': 'true'}
if LIVE_TECHJOBS:
    env.update({'CAREERREC_DATA_SYNC_ENABLED': 'true', 'CAREERREC_DATA_SYNC_CRON': '-', 'CAREERREC_ONET_ENABLED': 'false',
                'CAREERREC_TECHJOBS_ENABLED': 'true', 'TECHJOBS_API_KEY': '', 'CAREERREC_TECHJOBS_QUERY': 'Software Developer',
                'CAREERREC_TECHJOBS_CITY': 'hcm', 'CAREERREC_TECHJOBS_OCCUPATION_ID': str(PILOT_OCCUPATION),
                'CAREERREC_TECHJOBS_WINDOW_DAYS': '7', 'CAREERREC_TECHJOBS_TITLE_ALIASES': ALIASES,
                'CAREERREC_TECHJOBS_REFERENCE_COUNT': str(REFERENCE_COUNT)})


def expect_status(response, *expected):
    assert response.status in expected, (response.url, response.status, response.text())
    return response.json() if response.status != 204 and response.body() else None


def verify_market_evidence(page, web_url, occupation, other, recommendation):
    evidence_dir = os.environ.get('CAREERREC_REVIEW_EVIDENCE')
    output = Path(evidence_dir) if evidence_dir else None
    if output:
        output.mkdir(parents=True, exist_ok=True)

    def fits(label):
        assert label.evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')

    page.goto(web_url + f'/recommendations/compare?ids={occupation},{other}')
    expect(page.get_by_role('heading', name='Kết quả so sánh')).to_be_visible()
    label = page.locator('dd').filter(has_text='TechJobs.vn · Mẫu tin tuyển dụng')
    expect(label).to_have_count(1)
    pair = label.locator('..')
    assert pair.evaluate('(el) => el.parentElement.tagName === "DL" && '
                         'Array.from(el.children, node => node.tagName).join() === "DT,DD" && '
                         'el.previousElementSibling.querySelector("dt").textContent === "Cập nhật"')
    for width in (1440, 768, 390):
        page.set_viewport_size({'width': width, 'height': 900})
        fits(label)
        if output:
            pair.screenshot(path=output / f'so-sanh-nguon-{width}.png')

    # Thẻ gợi ý dùng đúng payload đọc từ backend, với nhãn vùng dài giả lập để kiểm tra ngắt dòng.
    long_region = 'Phạm vi kiểm thử bố cục ' + 'X' * 96
    card_data = dict(recommendation, marketEvidence=dict(recommendation['marketEvidence'], region=long_region))
    endpoint = re.compile(r'/api/v1/recommendations(?:\?.*)?$')
    cors = {'Access-Control-Allow-Origin': web_url, 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Allow-Methods': 'GET, OPTIONS'}
    def fixture(route):
        if route.request.method == 'OPTIONS':
            route.fulfill(status=204, headers=cors)
        else:
            route.fulfill(json=[card_data], headers=cors)
    page.route(endpoint, fixture)
    page.goto(web_url + '/recommendations')
    card = page.get_by_role('article').filter(has_text='TechJobs.vn · Mẫu tin tuyển dụng')
    expect(card.get_by_role('heading', name=recommendation['occupationTitle'])).to_be_visible()
    expect(card.get_by_role('button', name='Bỏ lưu nghề', exact=False)).to_be_visible()
    long_label = card.locator('p').filter(has_text=long_region)
    for width in (1440, 768, 390):
        page.set_viewport_size({'width': width, 'height': 900})
        fits(long_label)
        if output:
            card.screenshot(path=output / f'the-goi-y-nguon-{width}.png')
    page.unroute(endpoint)
    print('PASS · Nguồn LMI trong so sánh và thẻ gợi ý tại 1440/768/390 px')


with LOG.open('wb') as log:
    process = subprocess.Popen(['java.exe', '-jar', str(ROOT / 'backend/target/career-recommendation-0.0.1-SNAPSHOT.jar')],
                               env=env, stdout=log, stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW)
try:
    with sync_playwright() as playwright:
        request = playwright.request.new_context()
        for _ in range(100):
            if process.poll() is not None:
                raise AssertionError('Backend không khởi động. Xem log cô lập.')
            try:
                if request.get(BACKEND + '/api/health', timeout=1000).ok:
                    break
            except Exception:
                pass
            time.sleep(.5)
        else:
            raise AssertionError('Hết thời gian chờ health API')
        occupation, skill, ids = seed()
        code = sql(f'select code from occupations where id={occupation}')
        other = int(sql("select id from occupations where code='SOC-15-1253'"))
        password = secrets.token_hex(16)
        admin_email, candidate_email = 'phase2-admin@example.test', 'phase2-candidate@example.test'
        for email in [admin_email, candidate_email]:
            expect_status(request.post(API + '/auth/register', data={'email': email, 'password': password, 'fullName': 'Kiểm thử Phase 2'}), 200, 201)
        # Chỉ xác nhận hai tài khoản mới tạo trong database QA ngẫu nhiên của script.
        sql('update users set verified=true where email in (' + quoted(admin_email) + ',' + quoted(candidate_email) + ')')
        sql('update users set role=\'ROLE_ADMIN\' where email=' + quoted(admin_email))
        sql("insert into candidate_profiles(user_id,headline,preferred_location) select id,'Kiểm thử','HCMC' from users where email="
            + quoted(candidate_email) + " on conflict(user_id) do update set preferred_location='HCMC'")
        sessions = [expect_status(request.post(API + '/auth/login', data={'email': email, 'password': password}), 200)
                    for email in [admin_email, candidate_email]]
        admin, candidate = [{'Authorization': 'Bearer ' + session['accessToken']} for session in sessions]
        sync = API + '/admin/data-sync'
        if LIVE_TECHJOBS:
            for result_field in ('inserted_count', 'duplicate_count'):
                expect_status(request.post(sync + '/runs', headers=admin, data={'provider': 'TECHJOBS'}), 202)
                for _ in range(80):
                    view = expect_status(request.get(sync, headers=admin), 200)
                    if view['runs'] and view['runs'][0]['provider'] == 'TECHJOBS' and not view['busy']:
                        break
                    time.sleep(.5)
                run = view['runs'][0]
                assert run['status'] == 'SUCCESS' and run[result_field] == 1, run
                audit = expect_status(request.get(API + '/admin/audit-events', headers=admin,
                    params={'action': 'DATA_SYNC_STARTED', 'targetType': 'DATA_SYNC_RUN', 'targetId': str(run['id'])}), 200)
                assert len(audit['content']) == 1 and audit['content'][0]['actorLabel'] == admin_email
            ids.append(int(sql("select id from data_sync_observations where provider='TECHJOBS' and status='PENDING'")))
        sample_count, feed_count, sample_score = map(float, sql(
            f"select payload->>'openJobPostingsCount',payload->>'providerResultCount',payload->>'demandScore' "
            f"from data_sync_observations where id={ids[3]}").split('|'))
        compare = API + f'/recommendations/compare?occupationIds={occupation},{other}'
        def candidate_get(path):
            return expect_status(request.get(API + path, headers=candidate), 200)
        def target():
            return next(item for item in expect_status(request.get(compare, headers=candidate), 200) if item['occupationId'] == occupation)
        expect_status(request.post(sync + '/publications/preview', headers=candidate, data={'ids': [ids[0]]}), 403)
        expect_status(request.post(sync + '/publications/preview', data={'ids': [ids[0]]}), 401)
        java_skill = int(sql("select id from skills where code='SK-JAVA'"))
        expect_status(request.post(API + '/profile/skills', headers=candidate,
                                   data={'skillId': java_skill, 'proficiencyLevel': 'INTERMEDIATE', 'yearsExperience': 1}), 200, 201)
        expect_status(request.post(API + f'/profile/saved-occupations/{occupation}', headers=candidate), 200, 201, 204)
        # Chỉ đổi vùng ba dòng seed trong DB pilot để tạo trường hợp không có dữ liệu địa phương.
        assert target()['lmi']['region'] == 'HCMC'
        sql(f"update market_demand_indicators set region='FIXTURE_SEED_HCMC' where occupation_id={occupation} and region='HCMC'")
        baseline = target()
        assert baseline['lmi']['region'] == 'NATIONAL'
        saved = candidate_get('/profile/saved-occupations')
        profile = candidate_get('/profile')
        candidate_get('/recommendations?limit=3')
        history = candidate_get('/recommendations/history')
        assert candidate_get(f'/recommendations/{occupation}/skill-gap') is not None

        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={'width': 1440, 'height': 900})
        context.add_init_script('localStorage.setItem("token",' + json.dumps(sessions[0]['accessToken'])
                                + ');localStorage.setItem("user",' + json.dumps(json.dumps(sessions[0]['user'])) + ');')
        page = context.new_page()
        page.goto(web + '/admin/data-sync')
        expect(page.get_by_role('heading', name='Nguồn & đồng bộ dữ liệu')).to_be_visible()
        expect(page.get_by_text('Đã tắt hoặc chưa cấu hình', exact=False)).to_be_visible()
        for observation, summary, label, target_code in [
                (ids[0], 'O*NET® · Nghề · 15-1252.00', 'Nghề nghiệp nội bộ', 'SOC-15-1252'),
                (ids[1], 'O*NET® · Kỹ năng · 2.A.1.a', 'Kỹ năng nội bộ', 'PILOT-READING')]:
            row = page.get_by_text(summary, exact=True).locator('..')
            row.locator('summary').click()
            row.get_by_role('combobox', name=label).fill(target_code)
            row.get_by_role('option', name=re.compile(r' · ' + re.escape(target_code) + r'$')).click()
            row.get_by_role('button', name='Duyệt dữ liệu nguồn').click()
            expect(page.get_by_text(f'Đã duyệt bản ghi {observation}', exact=True)).to_be_visible()

        def approve(observation, **mapping):
            expect_status(request.post(sync + f'/observations/{observation}/review', headers=admin,
                                      data={'approved': True, **mapping}), 204)

        def preview(items):
            return expect_status(request.post(sync + '/publications/preview', headers=admin, data={'ids': items}), 200)

        def publish(items, expected_count, evidence, expected_updates=0):
            view = preview(items)
            assert view['inserted'] == expected_count and view['rejected'] == view['conflicting'] == 0, view
            assert view['updated'] == expected_updates, view
            data = {'ids': items, 'token': view['token'], 'evidence': evidence}
            result = expect_status(request.post(sync + '/publications', headers=admin, data=data), 200)
            assert expect_status(request.post(sync + '/publications', headers=admin, data=data), 200) == result
            return result['id']

        aliases = publish(ids[:2], 2, 'Đối chiếu Software Developers và Reading Comprehension theo O*NET 30.3')
        expect_status(request.post(sync + '/observations/bulk-approve', headers=admin, data={'ids': [ids[2]]}), 200)
        choose(page, 'Quyết định', 'Đã duyệt')
        relation = page.get_by_text('O*NET® · Quan hệ nghề và kỹ năng · 15-1252.00:2.A.1.a', exact=True).locator('..')
        relation.locator('summary').click()
        relation.get_by_role('checkbox').check()
        page.get_by_role('button', name='Xem trước 1 bản ghi').click()
        expect(page.get_by_text('1 thêm mới', exact=False)).to_be_visible()
        page.get_by_label('Bằng chứng đối chiếu').fill('O*NET 30.3 Essential Skills, IM 3.50, mã nghề 15-1252.00')
        page.get_by_role('button', name='Xác nhận xuất bản').click()
        expect(page.get_by_text('Đã xuất bản lượt ', exact=False)).to_be_visible()
        pub_relation = int(sql(f'select publication_id from data_publication_items where observation_id={ids[2]}'))
        assert sql(f"select importance_weight,is_required from occupation_skills where occupation_id={occupation} and skill_id={skill}") == '0.70|f'
        target_link = int(sql(f"select id from occupation_skills where occupation_id={occupation} and skill_id={skill}"))
        # Phiên bản giả lập chỉ kiểm thử cập nhật và hoàn tác, không đại diện cho một công bố O*NET.
        revision = int(sql("insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,"
                           "occupation_id,skill_id,payload) select run_id,provider,kind,source_url,external_id,'99.1',"
                           "occupation_id,skill_id,payload || '{\"importance\":4.05,\"fixture\":true}'::jsonb "
                           f"from data_sync_observations where id={ids[2]} returning id"))
        approve(revision, occupationId=occupation, skillId=skill)
        sql(f'update occupation_skills set importance_weight=0.72 where id={target_link}')
        assert preview([revision])['conflicting'] == 1
        sql(f'update occupation_skills set importance_weight=0.70 where id={target_link}')
        revised = publish([revision], 0, 'Phiên bản giả lập kiểm thử cập nhật dữ liệu do nguồn quản lý', expected_updates=1)
        assert sql(f'select importance_weight,is_required from occupation_skills where id={target_link}') == '0.81|f'
        assert preview([ids[2]])['unchanged'] == 1
        expect_status(request.post(sync + f'/publications/{pub_relation}/rollback', headers=admin), 409)
        expect_status(request.post(sync + f'/publications/{revised}/rollback', headers=admin), 204)
        assert sql(f'select importance_weight,is_required from occupation_skills where id={target_link}') == '0.70|f'
        rejected = preview([ids[3]])
        assert rejected['rejected'] == 1
        approve(ids[3], occupationId=occupation)
        expect_status(request.post(sync + '/publications', headers=admin,
                                   data={'ids': [ids[3]], 'token': rejected['token'], 'evidence': 'Mã xem trước đã cũ'}), 409)
        before_sample = target()
        # Làm lỗi lượt ghi sau khi API đã thêm bản ghi LMI vào giao dịch.
        sql("create function pilot_fail() returns trigger language plpgsql as $$ begin raise exception 'pilot rollback'; end; $$; "
            "create trigger pilot_fail before insert on data_publication_items for each row execute function pilot_fail()")
        sample_preview = preview([ids[3]])
        expect_status(request.post(sync + '/publications', headers=admin, data={
            'ids': [ids[3]], 'token': sample_preview['token'], 'evidence': 'Mẫu giả lập kiểm thử rollback nguyên tử'}), 500)
        assert sql("select count(*) from market_demand_indicators where region='TECHJOBS_HCMC'") == '0'
        sql('drop trigger pilot_fail on data_publication_items')
        sample = publish([ids[3]], 1, 'Mẫu giả lập cô lập, phép thử tích hợp điểm theo phạm vi nghề')
        after_sample = target()
        assert after_sample['lmi']['region'] == 'TECHJOBS_HCMC' and after_sample['lmi']['demandScore'] == sample_score
        market = expect_status(request.get(API + '/admin/lmi/records?region=TECHJOBS_HCMC', headers=admin), 200)
        assert any(row['occupationId'] == occupation and row['demandScore'] == sample_score
                   and row['marketEvidence']['windowDays'] == 7 for row in market['content'])
        old_demand = before_sample['lmi']['demandScore']
        assert abs(after_sample['finalScore'] - before_sample['finalScore'] - .30 * (sample_score - old_demand)) <= .11
        recommendation = next(row for row in candidate_get('/recommendations/preview?limit=50')
                              if row['occupationId'] == occupation)
        assert abs(recommendation['scoreBreakdown']['demandScore'] - sample_score) <= .05
        assert recommendation['marketEvidence']['origin'] == 'SAMPLE'
        assert candidate_get('/profile/saved-occupations') == saved
        assert candidate_get('/profile') == profile
        assert candidate_get('/recommendations/history') == history
        gap = candidate_get(f'/recommendations/{occupation}/skill-gap')
        assert any(row['skillId'] == skill and row['importanceWeight'] == .70 for row in gap['missingOptionalSkills'])
        evidence_dir = os.environ.get('CAREERREC_ADMIN_UC_EVIDENCE')
        if evidence_dir:
            from admin_uc_browser import verify_admin_flows
            verify_admin_flows(browser, sessions[0], web, API, request, admin, candidate,
                               occupation, other, sample, sql, Path(evidence_dir), expect_status)
        candidate_context = browser.new_context(viewport={'width': 390, 'height': 844})
        candidate_context.add_init_script('localStorage.setItem("token",' + json.dumps(sessions[1]['accessToken'])
                                          + ');localStorage.setItem("user",' + json.dumps(json.dumps(sessions[1]['user'])) + ');')
        candidate_page = candidate_context.new_page()
        candidate_page.goto(web + f'/recommendations/{occupation}/skill-gap')
        expect(candidate_page.get_by_text('Đọc hiểu văn bản', exact=True)).to_be_visible()
        verify_market_evidence(candidate_page, web, occupation, other, recommendation)
        candidate_page.goto(web + '/recommendations/history')
        expect(candidate_page.get_by_role('heading', name='Lịch sử gợi ý nghề nghiệp')).to_be_visible()
        candidate_context.close()
        assert sql(f'select code from occupations where id={occupation}') == code
        assert sql(f'select code from skills where id={skill}') == 'PILOT-READING'
        # Thay đổi do người quản trị thực hiện khiến bản ghi không còn an toàn để hoàn tác.
        sql(f'update occupation_skills set importance_weight=0.80 where occupation_id={occupation} and skill_id={skill}')
        assert preview([ids[2]])['conflicting'] == 1
        expect_status(request.post(sync + f'/publications/{pub_relation}/rollback', headers=admin), 409)
        assert sql(f'select importance_weight from occupation_skills where occupation_id={occupation} and skill_id={skill}') == '0.80'
        sql(f'update occupation_skills set importance_weight=0.70 where occupation_id={occupation} and skill_id={skill}')
        expect(page.get_by_text(f'Lượt {pub_relation} ·', exact=False)).to_be_visible()
        page.get_by_role('button', name=f'Hoàn tác lượt {pub_relation}', exact=True).click()
        page.get_by_role('button', name='Xác nhận hoàn tác').click()
        expect(page.get_by_text(f'Đã hoàn tác lượt {pub_relation}', exact=True)).to_be_visible()
        expect_status(request.post(sync + f'/publications/{sample}/rollback', headers=admin), 204)
        expect_status(request.post(sync + f'/publications/{aliases}/rollback', headers=admin), 204)
        assert target() == baseline
        assert sql("select count(*) from admin_audit_events where outcome='SUCCESS' and action_code in ('DATA_PUBLICATION_CREATED','DATA_PUBLICATION_ROLLED_BACK')") == '8'
        assert sql("select count(*) from admin_audit_events where outcome='FAILED' and action_code='DATA_PUBLICATION_CREATED'") == '1'
        assert int(sql("select count(*) from admin_audit_events where outcome='REJECTED' and action_code in ('DATA_PUBLICATION_CREATED','DATA_PUBLICATION_ROLLED_BACK')")) >= 1
        print('PASS Chromium / Spring / PostgreSQL; O*NET approved 3, published 3, rolled back 3')
        print(f'PASS LMI {"TechJobs thật" if LIVE_TECHJOBS else "fixture"}: {sample_count:g}/{feed_count:g} tin khớp; '
              f'nhu cầu {old_demand} -> {sample_score} -> {old_demand}; điểm so sánh'
              f' {before_sample["finalScore"]} -> {after_sample["finalScore"]}; saved/profile/history preserved')
        browser.close()
finally:
    process.terminate()
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()
    server.shutdown()
