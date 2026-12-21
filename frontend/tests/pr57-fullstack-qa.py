"""Real PostgreSQL/Spring/Chromium QA. Uses only dedicated qa-pr57-20261221 container."""
import os, secrets, subprocess, time, uuid
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
RUN=secrets.token_hex(3)
API='http://127.0.0.1:18097/api/v1'
PG=['docker','exec','-i','qa-pr57-20261221','psql','-U','qa','-d','qa_pr57','-Atq','-v','ON_ERROR_STOP=1']
def sql(s): return subprocess.check_output(PG,input=s.encode('utf-8')).decode('utf-8').strip()
class App(SimpleHTTPRequestHandler):
 def do_GET(self):
  if not self.path.startswith('/assets/'): self.path='/index.html'
  super().do_GET()
 def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',18997),partial(App,directory=ROOT/'frontend/dist'))
Thread(target=server.serve_forever,daemon=True).start()
env={**os.environ,'SPRING_DATASOURCE_URL':'jdbc:postgresql://127.0.0.1:15497/qa_pr57','POSTGRES_USER':'qa','POSTGRES_PASSWORD':'fixture-only','JWT_SECRET':secrets.token_hex(32),'BACKEND_PORT':'18097','SERVER_ADDRESS':'127.0.0.1','CORS_ALLOWED_ORIGINS':'http://127.0.0.1:18997','CAREERREC_DATA_SYNC_ENABLED':'false','CAREERREC_ONET_ENABLED':'false','CAREERREC_TECHJOBS_ENABLED':'false','CAREERREC_DATA_PUBLICATION_ENABLED':'false','CAREERREC_RECOMMENDATION_SAMPLE_ENABLED':'false','CAREERREC_DATA_SYNC_CRON':'-'}
log=open(ROOT/'backend/target/pr57-qa.log','w',encoding='utf-8')
proc=subprocess.Popen(['java','-jar',str(ROOT/'backend/target/career-recommendation-0.0.1-SNAPSHOT.jar')],env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
try:
 with sync_playwright() as pw:
  req=pw.request.new_context()
  def call(method,path,body=None,token=None,extra=None,expected=(200,201,204)):
   headers={'Authorization':'Bearer '+token} if token else {}
   headers.update(extra or {})
   r=getattr(req,method)(API+path,data=body,headers=headers)
   assert r.status in expected,(path,r.status,r.text()[:600])
   return r.json() if r.body() else None
  for _ in range(90):
   try:
    if req.get('http://127.0.0.1:18097/api/health',timeout=1000).ok: break
   except Exception: pass
   time.sleep(.5)
  else: raise AssertionError('QA backend health timeout')
  password='QaOnly-'+secrets.token_hex(12)
  for email in [f'pr57-{RUN}-admin@example.test',f'pr57-{RUN}-candidate@example.test']:
   call('post','/auth/register',dict(email=email,password=password,fullName='PR57 QA'))
  sql(f"update users set verified=true where email in ('pr57-{RUN}-admin@example.test','pr57-{RUN}-candidate@example.test'); update users set role='ROLE_ADMIN' where email='pr57-{RUN}-admin@example.test'; insert into candidate_profiles(user_id,headline,preferred_location) select id,'QA','DANANG' from users where email='pr57-{RUN}-candidate@example.test';")
  admin=call('post','/auth/login',dict(email=f'pr57-{RUN}-admin@example.test',password=password))
  candidate=call('post','/auth/login',dict(email=f'pr57-{RUN}-candidate@example.test',password=password))
  at,ct=admin['accessToken'],candidate['accessToken']
  occ=call('post','/admin/occupations',dict(code='PR57-QA-'+RUN,title='PR57 QA Career',description='Isolated acceptance',entrySalaryAvg=15000000,midSalaryAvg=30000000),at)
  oid=occ['id']; assert occ['entrySalaryAvg']==15000000 and occ['midSalaryAvg']==30000000
  # Duplicate occupation code is rejected by existing backend uniqueness guard.
  call('post','/admin/occupations',dict(code='PR57-QA-'+RUN,title='PR57 QA Career'),at,expected=(400,409))
  dictionary=call('get','/skills')
  for skill,required,weight in [(dictionary[0],True,.75),(dictionary[1],False,.5)]:
   payload=dict(skillId=skill['id'],isRequired=required,importanceWeight=weight)
   call('post',f'/admin/occupations/{oid}/skills',payload,at)
   call('post',f'/admin/occupations/{oid}/skills',payload,at)
   assert sql(f"select count(*) from occupation_skills where occupation_id={oid} and skill_id={skill['id']}")=="1"
  detail=call('get',f'/occupations/{oid}')
  assert detail['salaryRange']['min']==15000000 and detail['salaryRange']['max']==30000000
  assert detail['marketIndicators']['demandScore'] is None and detail['marketIndicators']['sourceName'] is None
  assert sorted(s['importanceType'] for s in detail['skills'])==['ESSENTIAL','OPTIONAL']
  # Candidate skill gives a stable nonzero baseline for assessing demand contribution.
  call('post','/profile/skills',dict(skillId=dictionary[0]['id'],proficiencyLevel='INTERMEDIATE',yearsExperience=1),ct)
  def recommendation():
   rows=call('get','/recommendations/preview?limit=50',token=ct)
   return next(r for r in rows if r['occupationId']==oid)
  before=recommendation()
  batch=dict(items=[dict(occupationId=oid,region='\\u0110\\u00e0 N\\u1eb5ng',snapshotDate='2026-12-21',demandScore=80.25,growthRatePct=-2.5,openJobPostingsCount=0)])
  # Decode literal escapes to keep fixture portable across Windows shells.
  batch['items'][0]['region']=batch['items'][0]['region'].encode().decode('unicode_escape')
  call('post','/admin/lmi/validate',batch,at)
  key={'Idempotency-Key':str(uuid.uuid4())}
  first=call('post','/admin/lmi/import',batch,at,key)
  second=call('post','/admin/lmi/import',batch,at,key)
  assert first==second
  assert sql(f"select count(*) from market_demand_indicators where occupation_id={oid} and region='DANANG'")=='1'
  history=call('get',f'/occupations/{oid}/lmi-history?region=DANANG')
  assert len(history)==1 and history[0]['region']=='DANANG' and history[0]['demandScore']==80.25
  assert history[0]['openJobPostingsCount']==0 and history[0]['competitiveIndex'] is None
  assert history[0]['marketEvidence']['origin']=='MANUAL'
  after=recommendation()
  assert after['marketEvidence']['region']=='DANANG' and after['scoreBreakdown']['demandScore']>before['scoreBreakdown']['demandScore']
  assert after['finalScore']>before['finalScore']
  browser=pw.chromium.launch()
  for session in [None,candidate]:
   context=browser.new_context()
   if session: context.add_init_script("localStorage.setItem('token',"+repr(ct)+");localStorage.setItem('user',"+repr(__import__('json').dumps(session['user']))+");")
   page=context.new_page();page.goto(f'http://127.0.0.1:18997/occupations/{oid}')
   expect(page.get_by_role('heading',name='PR57 QA Career',exact=True)).to_be_visible()
   expect(page.get_by_text('15\u201330 tri\u1ec7u',exact=False)).to_be_visible()
   expect(page.locator('body')).not_to_contain_text('WEF')
   expect(page.get_by_text('\u004e\u0068\u1eadp th\u1ee7 c\u00f4ng',exact=False)).to_be_visible()
   context.close()
  browser.close()
  print('PASS REAL QA: salaries, required/optional skills, Guest/Candidate detail, DANANG validation/import/persistence/history, manual provenance/nulls/zero, regional recommendation impact, duplicate occupation rejection, mapping upsert uniqueness and import idempotency',flush=True)
finally:
 proc.terminate()
 try: proc.wait(timeout=10)
 except subprocess.TimeoutExpired: proc.kill()
 log.close();server.shutdown()
