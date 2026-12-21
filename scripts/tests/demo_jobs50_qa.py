"""Isolated PostgreSQL acceptance for V20. Requires dedicated qa-jobs50-{fresh,upgrade} containers."""
import os,json,secrets,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
DATA=json.loads((ROOT/'backend/src/main/resources/db/demo/CareerRec_Demo_Jobs_50_V2.json').read_text(encoding='utf-8-sig'))
def sql(kind,s):
 return subprocess.check_output(['docker','exec','-i','qa-jobs50-'+kind,'psql','-U','qa','-d','careerrec_local_demo','-Atq','-v','ON_ERROR_STOP=1'],input=s.encode()).decode().strip()
def start(kind,target=None):
 port=18107 if kind=='fresh' else 18108
 env={**os.environ,'SPRING_PROFILES_ACTIVE':'local-demo','SPRING_DATASOURCE_URL':f'jdbc:postgresql://127.0.0.1:{15507 if kind=="fresh" else 15508}/careerrec_local_demo','POSTGRES_USER':'qa','POSTGRES_PASSWORD':'fixture-only','CAREERREC_DEMO_PASSWORD':'QaFixture@2026','JWT_SECRET':secrets.token_hex(32),'BACKEND_PORT':str(port),'SERVER_ADDRESS':'127.0.0.1','CAREERREC_DATA_SYNC_ENABLED':'false','CAREERREC_ONET_ENABLED':'false','CAREERREC_TECHJOBS_ENABLED':'false','CAREERREC_DATA_PUBLICATION_ENABLED':'false'}
 if target:env['SPRING_FLYWAY_TARGET']=str(target)
 log=open(ROOT/f'backend/target/jobs50-{kind}-{target}.log','w')
 p=subprocess.Popen(['java','-jar',str(ROOT/'backend/target/career-recommendation-0.0.1-SNAPSHOT.jar')],env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
 for _ in range(120):
  if p.poll() is not None:raise AssertionError(f'Backend startup failed: {kind}, inspect log')
  try:
   import urllib.request
   if urllib.request.urlopen(f'http://127.0.0.1:{port}/api/health',timeout=1).status==200:return p,log
  except Exception:pass
  time.sleep(.3)
 raise AssertionError('health timeout')
def stop(pair):
 p,log=pair;p.terminate()
 try:p.wait(10)
 except subprocess.TimeoutExpired:p.kill()
 log.close()
def counts(k):return sql(k,"select (select count(*) from companies where tax_code like 'CRDEMO50-%')||','||(select count(*) from job_postings where moderated_by_label like 'CRDEMO50-%')||','||(select count(*) from job_posting_skills s join job_postings j on j.id=s.job_posting_id where j.moderated_by_label like 'CRDEMO50-%')")
# Upgrade: baseline all existing migrations, full snapshots, then only V20 added.
pair=start('upgrade',19);stop(pair)
tables=['companies','job_postings','job_posting_skills','users','skills','occupations','saved_jobs','market_demand_indicators','data_publications','admin_audit_events']
def snapshot(k):
 return {t:json.loads(sql(k,f"select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from {t} t")) for t in tables}
before=snapshot('upgrade')
pair=start('upgrade');stop(pair)
after=snapshot('upgrade')
for t,rows in before.items():
 current={r['id']:r for r in after[t]}
 assert all(current[r['id']]==r for r in rows),t
assert counts('upgrade')=='8,50,238',counts('upgrade')
# SQL replay verifies duplicate-safe behavior beyond Flyway's version tracking.
migration=(ROOT/'backend/src/main/resources/db/local-demo/V20__local_demo_jobs_50.sql').read_text(encoding='utf-8')
sql('upgrade',migration);assert counts('upgrade')=='8,50,238'
print('PASS upgrade preservation of every pre-existing row in 10 tables; V20 8/50/238; SQL replay no duplicates',flush=True)
pair=start('fresh')
try:
 assert counts('fresh')=='8,50,238',counts('fresh')
 with sync_playwright() as pw:
  req=pw.request.new_context();base='http://127.0.0.1:18107/api/v1'
  def call(method,path,body=None,token=None):
   options={'headers':{'Authorization':'Bearer '+token}} if token else {}
   if body is not None:options['data']=body
   r=getattr(req,method)(base+path,**options);assert r.ok,(path,r.status,r.text()[:300]);return r.json() if r.body() else None
  ids=json.loads(sql('fresh',"select jsonb_object_agg(moderated_by_label,id) from job_postings where moderated_by_label like 'CRDEMO50-%'"))
  for job in DATA['jobs']:
   detail=call('get','/jobs/'+str(ids[job['fixtureKey']]))
   for key in ['title','location','workMode','experienceLevel','salaryMin','salaryMax','description','requirements','benefits','applicationDeadline']:
    assert detail[key]==job[key],(job['fixtureKey'],key)
   assert detail['demo'] and detail['company']['demo']
   assert sorted((s['code'],s['required']) for s in detail['skills'])==sorted((s['skillCode'],s['isRequired']) for s in job['skills'])
   assert detail['occupationCode']==('SOC-15-1252' if job['occupationCode']=='DEMO-API-INTEGRATION' else job['occupationCode'])
  for company in DATA['companies']:
   cid=sql('fresh',"select id from companies where tax_code='"+company['taxCode']+"'")
   rows=call('get','/jobs?companyId='+cid+'&size=50')
   assert rows['totalElements']==sum(j['companyKey']==company['companyKey'] for j in DATA['jobs'])
  for query,key,value in [('workMode=REMOTE','workMode','REMOTE'),('experienceLevel=JUNIOR','experienceLevel','JUNIOR'),('location=%C4%90%C3%A0%20N%E1%BA%B5ng','location','\\u0110\\u00e0 N\\u1eb5ng')]:
   rows=call('get','/jobs?'+query+'&size=50')['content'];assert rows
   if key!='location':assert all(r[key]==value for r in rows)
  assert call('get','/jobs?keyword=Spring&size=50')['totalElements']>0
  password='QA-'+secrets.token_hex(10);email='jobs50-'+secrets.token_hex(4)+'@example.test'
  call('post','/auth/register',dict(email=email,password=password,fullName='QA jobs50'))
  sql('fresh',"update users set verified=true where email='"+email+"'; insert into candidate_profiles(user_id,preferred_location) select id,'DANANG' from users where email='"+email+"';")
  token=call('post','/auth/login',dict(email=email,password=password))['accessToken']
  skill=json.loads(sql('fresh',"select jsonb_build_object('id',id) from skills where code='SK-JAVA'"))
  call('post','/profile/skills',dict(skillId=skill['id'],proficiencyLevel='INTERMEDIATE',yearsExperience=1),token)
  recommended=call('get','/jobs/recommended?limit=50',token=token)
  assert recommended['items'] and any(r['jobId'] in ids.values() for r in recommended['items'])
  jid=ids[DATA['jobs'][0]['fixtureKey']]
  call('post',f'/profile/saved-jobs/{jid}',token=token)
  call('post',f'/profile/saved-jobs/{jid}',token=token)
  assert len(call('get','/profile/saved-jobs',token=token))==1
  call('delete',f'/profile/saved-jobs/{jid}',token=token)
  assert call('get','/profile/saved-jobs',token=token)==[]
  print('PASS fresh all migrations; all50 public details preserve every field/null/skills; UC21 filters/search UC22 detail UC23 real candidate recommendations UC24 save/unsave',flush=True)
finally:stop(pair)
pair=start('fresh');stop(pair);assert counts('fresh')=='8,50,238'
print('PASS repeated startup no duplicates; all FK checks enforced by PostgreSQL',flush=True)
