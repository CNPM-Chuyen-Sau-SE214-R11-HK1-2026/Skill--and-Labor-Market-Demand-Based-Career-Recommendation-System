"""Kiểm thử React production bằng API giả lập, không kết nối DB demo."""
import argparse
import os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect

source = Path(__file__).with_name("admin-review-regressions.py").read_text(encoding="utf-8")
exec(compile(source.split("server = ThreadingHTTPServer")[0], str(Path(__file__).with_name("admin-review-regressions.py")), "exec"))
parser = argparse.ArgumentParser()
parser.add_argument("--before", action="store_true")
parser.add_argument("--output", required=True)
parser.add_argument("--dist")
args = parser.parse_args()
out = Path(args.output)
out.mkdir(parents=True, exist_ok=True)

class Fixture(ApiFixture):
    def __init__(self):
        super().__init__(approved=True)
        self.rollbacks = 0

    def handle(self, route):
        path = urlparse(route.request.url).path
        if path.endswith("/publications") and route.request.method == "GET":
            route.fulfill(json=[{"id":51,"evidence":"O*NET 30.3 · Dữ liệu giả lập phục vụ kiểm thử giao diện",
                "actor_label":"Quản trị viên QA","published_at":"2026-12-20T00:00:00Z",
                "item_count":24,"rolled_back_at":None,"source_stale":False}])
        elif path.endswith("/51/items"):
            route.fulfill(json=[{"observation_id":1,"provider":"ONET","external_id":"15-1252.00",
                "source_version":"30.3","source_url":"https://www.onetcenter.org/database.html",
                "target_id":8,"region":None,"observed_on":None,"previous_publication_id":None}])
        elif path.endswith("/rollback"):
            self.rollbacks += 1
            route.fulfill(status=409,json={"message":"Còn lượt xuất bản phụ thuộc."})
        else:
            super().handle(route)

server = ThreadingHTTPServer(("127.0.0.1",0),partial(App,directory=Path(args.dist) if args.dist else Path(__file__).resolve().parents[1]/"dist"))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width in (1440,1280,768,390):
            fixture=Fixture()
            context=browser.new_context(viewport={"width":width,"height":1000})
            context.add_init_script("""localStorage.setItem('token','mock-token-admin');
                localStorage.setItem('user',JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'QA',email:'qa@example.test'}));""")
            context.route("**/api/**",fixture.handle)
            page=context.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/admin/data-sync")
            expect(page.get_by_role("heading",name="Lịch sử xuất bản")).to_be_visible()
            page.get_by_role("heading",name="Xem trước và xuất bản",exact=True).scroll_into_view_if_needed()
            publication = page.locator("section[aria-labelledby='publication-title']")
            if not args.before:
                publication = publication.locator("..")
            capture_style = "header, a[href='#admin-main'] { visibility: hidden !important; }"
            publication.screenshot(path=str(out/f"{'before' if args.before else 'after'}-{width}.png"), style=capture_style)
            if not args.before:
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
                page.get_by_role("button",name="Nguồn gốc lượt 51").click()
                dialog=page.get_by_role("dialog")
                expect(dialog).to_be_visible()
                expect(dialog.get_by_role("link",name="O*NET® · 15-1252.00",exact=True)).to_be_visible()
                if width in (1440,390):
                    page.screenshot(path=str(out/f"provenance-{width}.png"))
                page.keyboard.press("Escape")
                expect(dialog).not_to_be_visible()
                expect(page.get_by_role("button",name="Nguồn gốc lượt 51")).to_be_focused()
                page.get_by_role("button",name="Hoàn tác lượt 51",exact=True).click()
                expect(page.get_by_role("dialog")).to_contain_text("24")
                page.get_by_role("dialog").get_by_role("button",name="Hủy",exact=True).click()
                assert fixture.rollbacks == 0
                page.get_by_role("button",name="Hoàn tác lượt 51",exact=True).click()
                page.get_by_role("dialog").get_by_role("button",name="Xác nhận hoàn tác",exact=True).click()
                expect(page.get_by_role("dialog").get_by_role("alert")).to_be_visible()
                assert fixture.rollbacks == 1
                page.get_by_role("dialog").get_by_role("button",name="Hủy",exact=True).click()
                if width == 1440:
                    page.route("**/publications", lambda route: route.fulfill(json=[]))
                    page.get_by_role("button", name="Làm mới lịch sử").click()
                    expect(page.get_by_text("Chưa có lượt xuất bản.", exact=False)).to_be_visible()
                    page.route("**/publications", lambda route: route.fulfill(status=503, json={"message":"Lỗi tải lịch sử giả lập"}))
                    page.get_by_role("button", name="Làm mới lịch sử").click()
                    expect(page.get_by_role("button", name="Thử tải lịch sử")).to_be_visible()
                    page.unroute("**/publications")
                    page.get_by_role("button", name="Thử tải lịch sử").click()
                    expect(page.get_by_role("rowheader", name="#51", exact=True)).to_be_visible()
                page.get_by_role("button", name="Chuyển sang chế độ tối").click()
                expect(page.locator("[data-candidate-theme]")).to_have_attribute("data-theme", "dark")
                page.get_by_role("region", name="Lịch sử xuất bản, cuộn ngang để xem đầy đủ").evaluate("(el) => el.scrollLeft = 0")
                publication.screenshot(path=str(out/f"dark-{width}.png"), style=capture_style)
            context.close()
        browser.close()
finally:
    server.shutdown()
print("PASS: publication responsive screenshots" + ("" if args.before else ", dialogs, focus restoration, rollback failure"))
