"""Regression nullable count/UUID trên React và backend QA thật, chỉ giả lập 503 để thử retry."""
import json
import re
import subprocess
import uuid
from playwright.sync_api import sync_playwright, expect

API = "http://127.0.0.1:18088/api/v1"
FRONT = "http://127.0.0.1:3038"
env = json.loads(subprocess.check_output(["docker","inspect","careerrec-final-qa-backend"]))[0]["Config"]["Env"]
assert "POSTGRES_DB=careerrec_real_pilot_qa" in env, "Chỉ chạy trên QA clone"
region = "QA_RC54_" + uuid.uuid4().hex[:8]
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context()
    context.add_init_script("Object.defineProperty(window.crypto,'randomUUID',{value:undefined});")
    login = context.request.post(API+"/auth/login", data={"email":"admin.demo@example.com","password":"CareerRecDemo@2026"})
    assert login.ok
    session = login.json()
    headers = {"Authorization":"Bearer "+session["accessToken"]}
    batch = {"items":[
        {"occupationId":1,"region":region,"snapshotDate":"2026-12-21","demandScore":70},
        {"occupationId":2,"region":region,"snapshotDate":"2026-12-21","demandScore":70,"openJobPostingsCount":0},
    ]}
    result = context.request.post(API+"/admin/lmi/import", headers={**headers,"Idempotency-Key":str(uuid.uuid4())}, data=batch)
    assert result.ok, result.text()
    data = context.request.get(API+"/admin/lmi/records?region="+region, headers=headers).json()["content"]
    assert {row["occupationId"]:row["openJobPostingsCount"] for row in data} == {1:None,2:0}
    ranking = context.request.get(API+"/admin/lmi/ranking?region="+region+"&snapshotDate=2026-12-21", headers=headers).json()
    assert {row["occupationId"]:row["openJobPostingsCount"] for row in ranking} == {1:None,2:0}
    page = context.new_page()
    page.goto(FRONT+"/login")
    page.evaluate("(s)=>{localStorage.setItem('token',s.accessToken);localStorage.setItem('user',JSON.stringify(s.user))}",session)
    page.goto(FRONT+"/admin/lmi")
    page.get_by_role("searchbox",name="Tên hoặc mã nghề").fill(data[0]["occupationCode"])
    page.get_by_role("button",name="Áp dụng",exact=True).click()
    for record in data:
        page.get_by_role("searchbox",name="Tên hoặc mã nghề").fill(record["occupationCode"])
        page.get_by_role("button",name="Áp dụng",exact=True).click()
        button = page.get_by_role("button",name=re.compile(f"Xem bản ghi #{record['id']}:"))
        row = button.locator("xpath=ancestor::tr")
        expect(row.get_by_role("cell").nth(4)).to_have_text("Chưa có" if record["occupationId"]==1 else "0")
        button.click()
        detail = page.get_by_role("dialog").get_by_text("Tin tuyển dụng",exact=True).locator("xpath=following-sibling::dd[1]")
        expect(detail).to_have_text("Chưa có dữ liệu" if record["occupationId"]==1 else "0 tin")
        page.keyboard.press("Escape")
    print("PASS null/zero API, bảng, chi tiết và ranking")
    calls = []
    def import_request(route):
        calls.append(route.request.headers["idempotency-key"])
        if len(calls)==1:
            route.fulfill(status=503, headers={"Access-Control-Allow-Origin":FRONT}, json={"message":"QA retry"})
        else:
            route.continue_()
    page.route("**/admin/lmi/import", import_request)
    page.goto(FRONT+"/admin/lmi?tab=import")
    field = page.get_by_role("textbox",name="Nội dung JSON")
    field.fill(json.dumps({"items":[batch["items"][0]]}))
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True).click()
    confirm = page.get_by_role("dialog").get_by_role("button",name="Xác nhận",exact=True)
    confirm.click()
    expect(page.get_by_role("dialog").get_by_role("alert")).to_be_visible()
    confirm.click()
    expect(page.get_by_role("button",name="Bắt đầu lần nhập mới")).to_be_visible()
    assert len(calls)==2 and calls[0]==calls[1]
    assert re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",calls[0])
    page.get_by_role("button",name="Bắt đầu lần nhập mới").click()
    field.fill(json.dumps({"items":[{**batch["items"][0],"demandScore":71}]}))
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True).click()
    page.get_by_role("dialog").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(page.get_by_role("button",name="Bắt đầu lần nhập mới")).to_be_visible()
    assert len(calls)==3 and calls[2]!=calls[0]
    page.reload()
    page.evaluate("Object.defineProperty(window.crypto,'getRandomValues',{value:undefined});")
    field = page.get_by_role("textbox",name="Nội dung JSON")
    field.fill(json.dumps({"items":[batch["items"][0]]}))
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("ngẫu nhiên an toàn")
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).not_to_be_visible()
    assert len(calls)==3
    print("PASS UUID fallback, retry giữ key, thao tác mới đổi key, thiếu secure randomness chặn preview")
    browser.close()
