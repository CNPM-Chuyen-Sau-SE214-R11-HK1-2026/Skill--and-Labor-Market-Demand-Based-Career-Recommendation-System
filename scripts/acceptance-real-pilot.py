"""Đối chiếu bản sao QA của dữ liệu thật; không ghi database demo."""
import json
import os
import re
import secrets
import subprocess
import time
import uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

API = "http://127.0.0.1:18088/api/v1"
DB = "careerrec_real_pilot_qa"
OUT = Path(os.environ.get("SE214_EVIDENCE", str(Path.home() / "AppData/Local/Temp/se214-final-evidence")))
OUT.mkdir(exist_ok=True, parents=True)

def docker(*args):
    result = subprocess.run(["docker", *args], capture_output=True, text=True, encoding="utf-8")
    assert result.returncode == 0, result.stderr
    return result.stdout.strip()

def sql(statement):
    return docker("exec","careerrec-final-qa-pg","psql","-U","careerrec_qa","-d",DB,"-At","-v","ON_ERROR_STOP=1","-c",statement)

def restart(sample=False, smtp=1025):
    config = json.loads(docker("inspect","careerrec-final-qa-backend"))[0]["Config"]
    env = dict(value.split("=",1) for value in config["Env"])
    assert env["POSTGRES_DB"] == DB
    env.update(CAREERREC_RECOMMENDATION_SAMPLE_ENABLED=str(sample).lower(),SPRING_MAIL_PORT=str(smtp))
    docker("stop","careerrec-final-qa-backend")
    docker("rm","careerrec-final-qa-backend")
    options = ["run","-d","--name","careerrec-final-qa-backend",
        "--label","com.docker.compose.project=careerrec-final-qa","--label","com.docker.compose.service=qa-backend",
        "--network","careerrec-local-demo_default",
        "-p","127.0.0.1:18088:8080"]
    for key in env:
        options += ["-e",key]
    result = subprocess.run(["docker",*options,"careerrec-local-demo-backend"],env={**os.environ,**env},
        capture_output=True,text=True)
    assert result.returncode == 0

def ready(request):
    for _ in range(90):
        try:
            if request.get("http://127.0.0.1:18088/api/health",timeout=2000).ok:
                return
        except Exception:
            pass
        time.sleep(1)
    raise AssertionError("Backend QA không sẵn sàng")

with sync_playwright() as pw:
    request = pw.request.new_context()
    ready(request)
    email = "pilot-"+uuid.uuid4().hex[:10]+"@careerrec.test"
    password = secrets.token_urlsafe(24)
    assert request.post(API+"/auth/register",data={"email":email,"password":password,"fullName":"QA real pilot"}).status == 201
    code = None
    for _ in range(30):
        for message in request.get("http://127.0.0.1:18025/api/v1/messages").json().get("messages",[]):
            if any(item.get("Address")==email for item in message.get("To",[])):
                text=request.get("http://127.0.0.1:18025/api/v1/message/"+message["ID"]).json()["Text"]
                code=re.search(r"\b[0-9]{8}\b",text).group()
                break
        if code: break
        time.sleep(.3)
    assert code
    assert request.post(API+"/auth/confirm",data={"email":email,"reset":False,"code":code}).ok
    token=request.post(API+"/auth/login",data={"email":email,"password":password}).json()["accessToken"]
    headers={"Authorization":"Bearer "+token}
    assert request.put(API+"/profile",headers=headers,data={"headline":"QA real pilot","preferredLocation":"HCMC","preferredProvinceCode":"79","workMode":"HYBRID"}).ok
    assert request.post(API+"/profile/skills",headers=headers,data={"skillId":1,"proficiencyLevel":"ADVANCED","yearsExperience":2}).ok
    def compare():
        response=request.get(API+"/recommendations/compare?occupationIds=6,1",headers=headers)
        assert response.ok, response.status
        return response.json()[0]
    before=compare()
    restart(sample=True); ready(request)
    preferred=compare()
    assert preferred["lmi"]["marketEvidence"]["origin"] == "MANUAL"
    assert preferred["finalScore"] == before["finalScore"]
    # Bản sao QA giữ nguyên hàng và ID để phục hồi sau thử fallback.
    sql("create table qa_saved_preferred as select * from market_demand_indicators where occupation_id=6 and region='HCMC'")
    sql("delete from market_demand_indicators where occupation_id=6 and region='HCMC'")
    try:
        sampled=compare()
        assert sampled["lmi"]["marketEvidence"]["origin"] == "SAMPLE", sampled["lmi"]
        assert sampled["lmi"]["marketEvidence"]["region"] == "HCMC"
        assert sampled["scoreBreakdown"]["formula"] == before["scoreBreakdown"]["formula"]
        delta=(sampled["scoreBreakdown"]["demandScore"]-before["scoreBreakdown"]["demandScore"])*.3
        assert abs((sampled["finalScore"]-before["finalScore"])-delta) < .15
    finally:
        sql("insert into market_demand_indicators select * from qa_saved_preferred")
        sql("drop table qa_saved_preferred")
    assert compare()["finalScore"] == before["finalScore"]
    (OUT/"real-pilot-comparison.json").write_text(json.dumps({
        "manualPreferred":before,"readFlagPreservesManual":preferred,"qaFallbackToPublishedSample":sampled,
        "restored":True},ensure_ascii=False,indent=2),encoding="utf-8")
    print("PASS dữ liệu thật trên QA: ưu tiên manual, fallback mẫu đã xuất bản, delta 30%, phục hồi ID/điểm")
    restart(sample=True,smtp=1); ready(request)
    failed_email="delivery-"+uuid.uuid4().hex[:10]+"@careerrec.test"
    assert request.post(API+"/auth/register",data={"email":failed_email,"password":password,"fullName":"QA delivery failure"}).status==201
    response=request.post(API+"/auth/code",data={"email":failed_email,"reset":False})
    unknown=request.post(API+"/auth/code",data={"email":"unknown-"+uuid.uuid4().hex+"@careerrec.test","reset":False})
    assert response.status == unknown.status == 200
    assert response.text() == unknown.text()
    assert request.post(API+"/auth/login",data={"email":failed_email,"password":password}).status==403
    restart(sample=True); ready(request)
    print("PASS SMTP thất bại an toàn, account chưa xác minh, response không lộ tồn tại account, SMTP QA đã phục hồi")
