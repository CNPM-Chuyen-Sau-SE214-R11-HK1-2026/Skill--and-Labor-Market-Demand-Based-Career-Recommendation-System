"""Browser regression tests for PR #51 RC-01 and RC-03 with API fixtures."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright
from admin_select import choose, select_box


class App(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(urlparse(self.path).path).suffix:
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *_args):
        pass


class ApiFixture:
    def __init__(self, approved=False, summary_failures=0):
        self.review_payload = {"approved": True, "occupationId": 8} if approved else None
        self.publication_posts = []
        self.summary_calls = 0
        self.summary_failures = summary_failures
        self.published = False
        self.delayed_occupation_a = None

    def handle(self, route):
        request = route.request
        path = urlparse(request.url).path
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                   "Access-Control-Allow-Methods": "GET, POST, OPTIONS"}
        if request.method == "OPTIONS":
            route.fulfill(status=204, headers=headers)
        elif path.endswith("/observations/summary"):
            self.summary_calls += 1
            if self.summary_failures and self.published:
                self.summary_failures -= 1
                route.fulfill(status=503, headers=headers, json={"message": "summary fixture unavailable"})
                return
            route.fulfill(headers=headers, json={"total": 1, "pending": int(self.review_payload is None),
                "approved": int(self.review_payload is not None), "rejected": 0, "published": int(self.published)})
        elif path.endswith("/observations/page"):
            status = parse_qs(urlparse(request.url).query).get("status", ["PENDING"])[0]
            if (status == "PENDING") == (self.review_payload is None):
                row = {"id": 1, "provider": "ONET", "kind": "OCCUPATION", "run_id": 1,
                    "source_url": "https://www.onetcenter.org/database.html", "source_version": "30.3",
                    "external_id": "11-1011.00", "collected_at": "2026-12-20T00:00:00Z",
                    "observed_on": None, "region": None,
                    "occupation_id": 7 if self.review_payload is None else self.review_payload["occupationId"],
                    "skill_id": None, "payload": json.dumps({"title": "Fixture occupation"}),
                    "growth_rate_pct": None}
                route.fulfill(headers=headers, json={"items": [row], "nextBefore": None})
            else:
                route.fulfill(headers=headers, json={"items": [], "nextBefore": None})
        elif path.endswith("/occupations/7"):
            self.delayed_occupation_a = route
        elif path.endswith("/occupations"):
            route.fulfill(headers=headers, json={"content": [
                {"id": 7, "code": "11-1011.00", "title": "Chief Executives"},
                {"id": 8, "code": "SOC-15-1252", "title": "Software Developers"},
            ], "pageNumber": 0, "pageSize": 10, "totalElements": 2, "totalPages": 1, "last": True})
        elif path.endswith("/observations/1/review"):
            self.review_payload = request.post_data_json
            route.fulfill(status=204, headers=headers)
        elif path.endswith("/publications/preview"):
            route.fulfill(headers=headers, json={"enabled": True, "token": "fixture-token", "inserted": 1,
                "updated": 0, "unchanged": 0, "conflicting": 0, "rejected": 0, "items": []})
        elif path.endswith("/publications") and request.method == "POST":
            self.publication_posts.append(request.post_data_json)
            self.published = True
            route.fulfill(headers=headers, json={"id": 51})
        elif path.endswith("/publications"):
            history = [{"id": 51, "evidence": "Fixture evidence", "actor_label": "QA",
                "published_at": "2026-12-20T00:00:00Z", "item_count": 1,
                "rolled_back_at": None, "source_stale": False}] if self.published else []
            route.fulfill(headers=headers, json=history)
        elif path.endswith("/data-sync"):
            route.fulfill(headers=headers, json={"enabled": True, "busy": False, "cron": "-",
                "nextRun": None, "providers": [{"name": "ONET", "enabled": True, "priority": 10,
                "status": "UNVERIFIED", "lastSuccess": None}], "runs": []})
        else:
            route.fulfill(status=204, headers=headers)


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(
    App, directory=Path(__file__).resolve().parents[1] / "dist"))
Thread(target=server.serve_forever, daemon=True).start()
fixture = ApiFixture()
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={"width": 1440, "height": 950})
        context.add_init_script("""localStorage.setItem('token','mock-token-admin');
            localStorage.setItem('user', JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'QA',email:'qa@example.test'}));""")
        context.route("**/api/**", fixture.handle)
        page = context.new_page()
        page.set_default_timeout(8000)
        page.goto(f"http://127.0.0.1:{server.server_port}/admin/data-sync")
        expect(page.get_by_role("heading", name="Nguồn & đồng bộ dữ liệu")).to_be_visible()
        published_value = page.get_by_text("Đã xuất bản", exact=True).locator("xpath=..").locator("strong")
        expect(published_value).to_have_text("0")

        page.locator("summary").filter(has_text="11-1011.00").click()
        field = page.get_by_role("combobox", name="Nghề nghiệp nội bộ")
        expect(field).to_be_visible()
        page.wait_for_timeout(100)
        assert fixture.delayed_occupation_a is not None, "label request for occupation A was not held"
        field.fill("Software")
        expect(page.get_by_role("option", name="Software Developers · SOC-15-1252")).to_be_visible()
        page.get_by_role("option", name="Software Developers · SOC-15-1252").click()
        expect(field).to_have_value("Software Developers · SOC-15-1252")
        fixture.delayed_occupation_a.fulfill(headers={"Access-Control-Allow-Origin": "*"},
            json={"id": 7, "code": "11-1011.00", "title": "Chief Executives"})
        expect(field).to_have_value("Software Developers · SOC-15-1252")
        page.get_by_role("button", name="Duyệt dữ liệu nguồn").click()
        expect(page.get_by_text("Đã duyệt bản ghi 1")).to_be_visible()
        assert fixture.review_payload == {"approved": True, "occupationId": 8}, fixture.review_payload

        choose(page, "Quyết định", "Đã duyệt")
        page.locator("summary").filter(has_text="11-1011.00").click()
        page.get_by_role("checkbox", name="Xác nhận ánh xạ quan sát 1").check()
        steps = page.get_by_role("list", name="Quy trình xuất bản")
        expect(steps.locator("[aria-current='step']")).to_contain_text("Xem trước")
        page.get_by_role("button", name="Xem trước 1 bản ghi").click()
        expect(steps.locator("[aria-current='step']")).to_contain_text("Bằng chứng")
        page.get_by_label("Bằng chứng đối chiếu").fill("Fixture publication evidence")
        expect(steps.locator("[aria-current='step']")).to_contain_text("Xuất bản")
        page.get_by_role("button", name="Xác nhận xuất bản").click()
        expect(page.get_by_text("Đã xuất bản lượt 51")).to_be_visible()
        expect(published_value).to_have_text("1")
        expect(steps.locator("[aria-current='step']")).to_contain_text("Kiểm tra kết quả")
        history_row = page.get_by_role("row").filter(has=page.get_by_role("rowheader", name="#51", exact=True))
        expect(history_row.get_by_role("cell", name="1", exact=True)).to_be_visible()
        expect(history_row.get_by_role("cell", name="QA", exact=True)).to_be_visible()
        expect(history_row.locator("time")).to_have_attribute("datetime", "2026-12-20T00:00:00Z")
        assert len(fixture.publication_posts) == 1
        assert fixture.publication_posts[0]["ids"] == [1]
        page.wait_for_timeout(250)
        assert fixture.summary_calls == 2, fixture.summary_calls
        assert len(fixture.publication_posts) == 1

        recovery = ApiFixture(approved=True, summary_failures=1)
        context2 = browser.new_context(viewport={"width": 1440, "height": 950})
        context2.add_init_script("""localStorage.setItem('token','mock-token-admin');
            localStorage.setItem('user', JSON.stringify({id:1,role:'ROLE_ADMIN',fullName:'QA',email:'qa@example.test'}));""")
        context2.route("**/api/**", recovery.handle)
        page2 = context2.new_page()
        page2.set_default_timeout(8000)
        page2.goto(f"http://127.0.0.1:{server.server_port}/admin/data-sync")
        expect(page2.get_by_text("Đã xuất bản", exact=True).locator("xpath=..").locator("strong")).to_have_text("0")
        choose(page2, "Quyết định", "Đã duyệt")
        page2.locator("summary").filter(has_text="11-1011.00").click()
        page2.get_by_role("checkbox", name="Xác nhận ánh xạ quan sát 1").check()
        page2.get_by_role("button", name="Xem trước 1 bản ghi").click()
        page2.get_by_label("Bằng chứng đối chiếu").fill("Fixture publication evidence")
        page2.get_by_role("button", name="Xác nhận xuất bản").click()
        expect(page2.get_by_text("Đã xuất bản lượt 51")).to_be_visible()
        expect(page2.get_by_text("Không tải được số liệu tổng hợp; đây không phải số 0.")).to_be_visible()
        assert len(recovery.publication_posts) == 1
        page2.get_by_role("button", name="Thử tải lại").click()
        expect(page2.get_by_text("Đã xuất bản", exact=True).locator("xpath=..").locator("strong")).to_have_text("1")
        assert recovery.summary_calls == 3, recovery.summary_calls
        assert len(recovery.publication_posts) == 1
        context2.close()
        browser.close()
finally:
    server.shutdown()
print("PASS: RC-01 stale label race and RC-03 published KPI/history refresh; one publication POST")
