"""Nghiệm thu bằng dịch vụ thật trên database QA riêng; không route/mock API."""
import json
import os
import re
import secrets
import subprocess
import time
import uuid
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

FRONT = "http://127.0.0.1:3038"
API = "http://127.0.0.1:18088/api/v1"
MAIL = "http://127.0.0.1:18025"
EMAIL = "final-" + uuid.uuid4().hex[:12] + "@careerrec.test"
PASSWORD = secrets.token_urlsafe(24) + "@a9"
NEW_PASSWORD = secrets.token_urlsafe(24) + "@b9"
OUT = Path(os.environ.get("SE214_EVIDENCE", str(Path.home() / "AppData/Local/Temp/se214-final-evidence")))
OUT.mkdir(parents=True, exist_ok=True)

def sql(statement):
    result = subprocess.run(["docker", "exec", "careerrec-final-qa-pg", "psql", "-U", "careerrec_qa",
        "-d", "careerrec_final_browser", "-At", "-v", "ON_ERROR_STOP=1", "-c", statement],
        capture_output=True, text=True, encoding="utf-8")
    assert result.returncode == 0, result.stderr
    return result.stdout.strip()

def otp(request, previous=None, reset=False):
    for _ in range(30):
        rows = request.get(MAIL + "/api/v1/messages").json().get("messages", [])
        for message in rows:
            if (message["ID"] != previous and ("Đặt lại" in message.get("Subject", "")) == reset
                    and any(to.get("Address") == EMAIL for to in message.get("To", []))):
                body = request.get(MAIL + "/api/v1/message/" + message["ID"]).json()
                match = re.search(r"\b[0-9]{8}\b", body.get("Text", ""))
                if match:
                    return match.group(), message["ID"]
        time.sleep(.3)
    raise AssertionError("Không nhận được OTP qua Mailpit")

def status(response, expected):
    assert response.status == expected, (response.status, response.text()[:300])
    return response

def enter_code(page, code):
    for i, digit in enumerate(code):
        page.get_by_role("textbox", name=f"Chữ số {i+1} trên 8", exact=True).fill(digit)

def pdf():
    stream = b"BT /F1 12 Tf 40 100 Td (CareerRec QA Java SQL) Tj ET"
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length "+str(len(stream)).encode()+b" >>\nstream\n"+stream+b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    result = b"%PDF-1.4\n"
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(result))
        result += str(i).encode()+b" 0 obj\n"+obj+b"\nendobj\n"
    xref = len(result)
    result += b"xref\n0 6\n0000000000 65535 f \n"
    result += b"".join(f"{offset:010} 00000 n \n".encode() for offset in offsets)
    return result+b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+str(xref).encode()+b"\n%%EOF"

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context(viewport={"width":1440, "height":1000})
    page = context.new_page()
    request = context.request
    page.goto(FRONT + "/register")
    page.get_by_label("Họ và tên", exact=True).fill("QA Nghiệm thu cuối")
    page.get_by_label("Email", exact=True).fill(EMAIL)
    page.get_by_label("Mật khẩu (tối thiểu 8 ký tự)", exact=True).fill(PASSWORD)
    page.get_by_label("Xác nhận mật khẩu", exact=True).fill(PASSWORD)
    page.get_by_role("button", name="Tạo tài khoản", exact=True).click()
    page.wait_for_url("**/verify")
    code, message_id = otp(request)
    status(request.post(API+"/auth/login",data={"email":EMAIL,"password":PASSWORD}),403)
    digest = sql(f"select digest from email_codes where user_id=(select id from users where email='{EMAIL}')")
    assert code not in digest
    status(request.post(API+"/auth/confirm",data={"email":EMAIL,"reset":False,"code":"00000000"}),400)
    sql(f"update email_codes set sent=now()-interval '11 minutes' where user_id=(select id from users where email='{EMAIL}')")
    status(request.post(API+"/auth/confirm",data={"email":EMAIL,"reset":False,"code":code}),400)
    sql(f"update email_codes set sent=now() where user_id=(select id from users where email='{EMAIL}')")
    for _ in range(4):
        status(request.post(API+"/auth/confirm",data={"email":EMAIL,"reset":False,"code":"00000000"}),400)
    status(request.post(API+"/auth/confirm",data={"email":EMAIL,"reset":False,"code":code}),400)
    sql(f"update users set otp_sent_at=now()-interval '61 seconds' where email='{EMAIL}'")
    status(request.post(API+"/auth/code",data={"email":EMAIL,"reset":False}),200)
    code, message_id = otp(request,message_id)
    digest = sql(f"select digest from email_codes where user_id=(select id from users where email='{EMAIL}')")
    status(request.post(API+"/auth/code",data={"email":EMAIL,"reset":False}),200)
    assert sql(f"select digest from email_codes where user_id=(select id from users where email='{EMAIL}')") == digest
    enter_code(page,code)
    page.get_by_role("button",name="Xác minh",exact=True).click()
    expect(page.get_by_role("heading",name="Email đã được xác minh")).to_be_visible()
    status(request.post(API+"/auth/confirm",data={"email":EMAIL,"reset":False,"code":code}),400)
    page.goto(FRONT+"/login")
    page.get_by_label("Email",exact=True).fill(EMAIL)
    page.get_by_label("Mật khẩu",exact=True).fill(PASSWORD)
    page.get_by_role("button",name="Đăng nhập",exact=True).click()
    page.wait_for_url("**/dashboard")
    old_token = page.evaluate("localStorage.getItem('token')")
    status(request.get(API+"/admin/lmi/records",headers={"Authorization":"Bearer "+old_token}),403)
    print("PASS đăng ký, Mailpit, hash OTP, chưa xác minh, sai/hết hạn/tái sử dụng, cooldown, giới hạn 5 lần, login Candidate/RBAC")
    page.evaluate("localStorage.removeItem('token');localStorage.removeItem('user')")
    page.reload()
    sql(f"update users set otp_sent_at=now()-interval '61 seconds' where email='{EMAIL}'")
    page.goto(FRONT+"/forgot-password")
    page.get_by_label("Email đăng ký",exact=True).fill(EMAIL)
    page.get_by_role("button",name="Gửi mã",exact=True).click()
    reset_code, message_id = otp(request,message_id,reset=True)
    enter_code(page, reset_code)
    page.get_by_label("Mật khẩu mới (8–64 ký tự)",exact=True).fill(NEW_PASSWORD)
    page.get_by_label("Xác nhận mật khẩu mới",exact=True).fill(NEW_PASSWORD)
    page.get_by_role("button",name="Đổi mật khẩu",exact=True).click()
    expect(page.get_by_role("heading",name="Đã đổi mật khẩu")).to_be_visible()
    status(request.get(API+"/auth/me",headers={"Authorization":"Bearer "+old_token}),401)
    status(request.post(API+"/auth/login",data={"email":EMAIL,"password":PASSWORD}),401)
    candidate = status(request.post(API+"/auth/login",data={"email":EMAIL,"password":NEW_PASSWORD}),200).json()
    print("PASS khôi phục mật khẩu qua Mailpit, mật khẩu cũ bị từ chối, token cũ vô hiệu")
    candidate_headers = {"Authorization":"Bearer "+candidate["accessToken"]}
    status(request.put(API+"/profile",headers=candidate_headers,data={
        "headline":"QA Java Developer","yearsOfExperience":2,"preferredLocation":"HCMC","workMode":"HYBRID",
        "salaryCurrency":"VND","salaryPeriod":"MONTH"}),200)
    skills = status(request.get(API+"/skills"),200).json()
    status(request.post(API+"/profile/skills",headers=candidate_headers,data={
        "skillId":skills[0]["id"],"proficiencyLevel":"ADVANCED","yearsExperience":2}),201)
    document = pdf()
    status(request.put(API+"/profile/cv",headers={**candidate_headers,"Content-Type":"application/pdf","X-File-Name":"qa.pdf"},data=document),204)
    assert status(request.get(API+"/profile/cv",headers=candidate_headers),200).body() == document
    recommendations = status(request.get(API+"/recommendations",headers=candidate_headers),200).json()
    assert len(recommendations) >= 2
    ids = [str(row["occupationId"]) for row in recommendations[:2]]
    assert recommendations[0]["scoreBreakdown"]["formula"] == "0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch"
    status(request.get(API+"/recommendations/"+ids[0]+"/skill-gap",headers=candidate_headers),200)
    status(request.get(API+"/recommendations/compare?occupationIds="+",".join(ids),headers=candidate_headers),200)
    status(request.post(API+"/profile/saved-occupations/"+ids[0],headers=candidate_headers),200)
    status(request.get(API+"/recommendations/history",headers=candidate_headers),200)
    jobs = status(request.get(API+"/jobs?size=10"),200).json()
    if jobs["content"]:
        status(request.post(API+"/profile/saved-jobs/"+str(jobs["content"][0]["id"]),headers=candidate_headers),200)
    status(request.get(API+"/profile/saved-jobs",headers=candidate_headers),200)
    print("PASS profile, kỹ năng, CV PDF, gợi ý 60/30/10, Skill Gap, so sánh, lưu nghề, lịch sử, jobs/saved jobs")

    # Quyền Admin chỉ được cấp cho tài khoản QA mới trong database QA.
    sql(f"update users set role='ROLE_ADMIN' where email='{EMAIL}'")
    admin = status(request.post(API+"/auth/login",data={"email":EMAIL,"password":NEW_PASSWORD}),200).json()
    headers = {"Authorization":"Bearer "+admin["accessToken"]}
    seeded = status(request.get(API+"/admin/lmi/records?origin=SYNTHETIC&verification=UNVERIFIED",headers=headers),200).json()
    assert seeded["totalElements"] > 0 and all(row["dataOrigin"] == "SYNTHETIC" for row in seeded["content"])
    detail = status(request.get(API+"/admin/lmi/records/"+str(seeded["content"][0]["id"])+"/provenance",headers=headers),200).json()
    assert detail["origin"] == "SYNTHETIC" and detail["provider"] is None
    status(request.get(API+"/admin/lmi/records?origin=INVALID",headers=headers),400)
    page.goto(FRONT+"/login")
    page.evaluate("(s)=>{localStorage.setItem('token',s.accessToken);localStorage.setItem('user',JSON.stringify(s.user))}",admin)
    page.goto(FRONT+"/admin/lmi?tab=import")
    imports = []
    page.on("request", lambda r: imports.append(r) if r.method=="POST" and r.url.endswith("/admin/lmi/import") else None)
    batch = {"items":[{"occupationCode":"SOC-15-1252","region":"HCMC","snapshotDate":"2026-12-21","demandScore":73.25}]}
    existing_count = int(sql("select count(*) from market_demand_indicators m join occupations o on o.id=m.occupation_id where o.code='SOC-15-1252' and m.region='HCMC' and m.snapshot_date='2026-12-21'"))
    field = page.get_by_role("textbox",name="Nội dung JSON")
    field.fill(json.dumps(batch))
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).to_be_visible()
    assert not imports
    page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True).click()
    page.get_by_role("dialog").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(page.get_by_role("button",name="Bắt đầu lần nhập mới")).to_be_visible()
    expect(page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True)).not_to_be_visible()
    assert len(imports)==1
    key = imports[0].headers.get("idempotency-key")
    assert key
    first = status(request.post(API+"/admin/lmi/import",headers={**headers,"Idempotency-Key":key},data=batch),200).json()
    assert first["recordsInserted"] == 1-existing_count
    assert first["recordsUpdated"] == existing_count
    assert int(sql(f"select count(*) from admin_audit_events where actor_label='{EMAIL}' and action_code='LMI_BATCH_IMPORTED'")) == 1
    page.get_by_role("button",name="Bắt đầu lần nhập mới").click()
    expect(field).to_have_value("")
    manual = page.locator("details").filter(has_text="Nhập từng bản ghi")
    manual.locator("summary").click()
    manual.get_by_label("Mã nghề",exact=True).fill("SOC-15-1252")
    manual.get_by_label("Khu vực",exact=True).fill("HANOI")
    manual.get_by_label("Ngày thống kê",exact=True).fill("2026-12-21")
    manual.get_by_label("Điểm nhu cầu",exact=True).fill("72")
    manual.get_by_role("button",name="Thêm vào lô").click()
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).to_be_visible()
    page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True).click()
    page.get_by_role("dialog").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(page.get_by_role("button",name="Bắt đầu lần nhập mới")).to_be_visible()
    page.get_by_role("button",name="Bắt đầu lần nhập mới").click()
    field.fill(json.dumps(batch))
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).to_be_visible()
    field.fill(json.dumps({**batch,"items":[{**batch["items"][0],"demandScore":75}]}))
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).not_to_be_visible()
    csv = b"occupationCode,region,snapshotDate,demandScore,growthRatePct,openJobPostingsCount,competitiveIndex\nSOC-15-1252,DANANG,2026-12-21,74,,0,\n"
    page.locator("input[type=file]").set_input_files({"name":"qa.csv","mimeType":"text/csv","buffer":csv})
    page.get_by_role("button",name="Kiểm tra và xem trước",exact=True).click()
    expect(page.get_by_role("heading",name="Xem trước dữ liệu đã kiểm tra")).to_be_visible()
    page.get_by_role("button",name="Xác nhận nhập 1 bản ghi",exact=True).click()
    page.get_by_role("dialog").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(page.get_by_role("button",name="Bắt đầu lần nhập mới")).to_be_visible()
    assert len(imports)==3
    assert imports[2].headers["idempotency-key"] != key
    print("PASS import JSON/CSV, soạn thủ công, tiêu thụ preview, replay không thêm audit, thay input hủy preview")
    for width in (1440,1280,768,390):
        page.set_viewport_size({"width":width,"height":1000})
        page.goto(FRONT+"/admin/lmi")
        expect(page.get_by_role("region",name="Bảng bản ghi LMI")).to_be_visible()
        expect(page.get_by_role("columnheader",name="Nguồn và xác minh")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.screenshot(path=str(OUT/f"lmi-real-qa-{width}.png"),full_page=True)
    print("PASS responsive LMI thực 1440/1280/768/390")
    browser.close()
