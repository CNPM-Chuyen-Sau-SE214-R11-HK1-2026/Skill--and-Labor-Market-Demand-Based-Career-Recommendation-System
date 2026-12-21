"""Kiểm tra đọc trên demo thật; không gửi import, publication hoặc rollback."""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "frontend/tests"))
from admin_select import choose

OUT = Path(os.environ.get("SE214_EVIDENCE", str(Path.home() / "AppData/Local/Temp/se214-final-evidence")))
OUT.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width":1440,"height":1000})
    page.goto("http://127.0.0.1:13077/login")
    page.get_by_label("Email",exact=True).fill("admin.demo@example.com")
    page.get_by_label("Mật khẩu",exact=True).fill("CareerRecDemo@2026")
    page.get_by_role("button",name="Đăng nhập",exact=True).click()
    page.wait_for_url("**/admin")
    token = page.evaluate("localStorage.getItem('token')")
    headers = {"Authorization":"Bearer "+token}
    for origin, count in (("SYNTHETIC",144),("LEGACY",12),("MANUAL",1),("SAMPLE",1)):
        response = page.request.get("http://127.0.0.1:18077/api/v1/admin/lmi/records?origin="+origin,headers=headers)
        assert response.ok, response.status
        rows = response.json()
        assert rows["totalElements"] == count, (origin,rows["totalElements"])
        assert all(row["dataOrigin"] == origin for row in rows["content"])
    detail=page.request.get("http://127.0.0.1:18077/api/v1/admin/lmi/records/157/provenance",headers=headers)
    assert detail.ok
    data=detail.json()
    assert data["provider"] == "TECHJOBS" and data["sample_count"] == "3"
    assert data["provider_result_count"] == "5" and data["reference_count"] == "6"
    for width in (1440,1280,768,390):
        page.set_viewport_size({"width":width,"height":1000})
        for path, heading, name in (
            ("/admin/lmi","Danh sách dữ liệu thị trường","lmi"),
            ("/admin/data-sync","Nguồn & đồng bộ dữ liệu","sync"),
            ("/admin","Lịch sử nhu cầu","dashboard"),
        ):
            page.goto("http://127.0.0.1:13077"+path)
            expect(page.get_by_role("heading",name=heading,exact=True)).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width,path)
            page.screenshot(path=str(OUT/f"demo-{name}-{width}.png"),full_page=True)
    page.set_viewport_size({"width":1440,"height":1000})
    page.goto("http://127.0.0.1:13077/admin/lmi")
    choose(page,"Nguồn dữ liệu","Mẫu bên ngoài đã xuất bản")
    page.get_by_role("button",name="Áp dụng",exact=True).click()
    page.get_by_role("button",name=re.compile("Xem bản ghi #157:")).click()
    dialog=page.get_by_role("dialog")
    expect(dialog.get_by_text("TECHJOBS",exact=True)).to_be_visible()
    expect(dialog.get_by_role("alert")).to_contain_text("metadata O*NET")
    page.screenshot(path=str(OUT/"demo-lmi-provenance-warning.png"))
    page.keyboard.press("Escape")
    page.goto("http://127.0.0.1:13077/admin/data-sync")
    page.get_by_role("button",name="Nguồn gốc lượt 3",exact=True).click()
    expect(page.get_by_role("dialog").get_by_role("alert")).to_contain_text("metadata O*NET")
    page.screenshot(path=str(OUT/"demo-publication-provenance.png"))
    page.keyboard.press("Escape")
    for path in ("/admin/users","/admin/taxonomy","/admin/audit","/admin/settings"):
        page.goto("http://127.0.0.1:13077"+path)
        expect(page.locator("main h1")).to_be_visible()
    print("PASS demo thật: Admin, nguồn LMI 144/12/1/1, metadata mẫu, cảnh báo evidence cũ, publication modal, dashboard/audit/settings, responsive 4 kích thước")
    browser.close()
