#!/usr/bin/env python3
"""UC-21..24 browser checks against run-specific fixtures in the E2E database.

Use the same E2E_JOB_RUN_ID and disposable stack as test-jobs-uc21-24-e2e.py.
"""

import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlencode

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from jobs_e2e_support import api, fixture_id, fixture_job, fixture_session

WEB_URL = os.environ.get("E2E_WEB_URL", "http://localhost:3000").rstrip("/")
SAVED = "/api/v1/profile/saved-jobs"
SAVED_LIST = re.compile(re.escape(SAVED) + "$")
RECOMMENDED = "**/api/v1/jobs/recommended?*"


def link_for_job(page, title):
    return page.get_by_role("link", name=title, exact=True)


def job_card(page, title):
    return page.get_by_role("article").filter(has=link_for_job(page, title))


def sign_in(page, session):
    page.goto(WEB_URL)
    page.evaluate("""session => {
        localStorage.setItem('token', session.accessToken);
        localStorage.setItem('user', JSON.stringify(session.user));
    }""", session)


def guest_checks(page, target):
    title = target["title"]
    page.goto(f"{WEB_URL}/occupations/{target['occupationId']}")
    page.get_by_role("link", name="Xem việc làm liên quan", exact=True).click()
    page.wait_for_url(f"**/jobs?occupationId={target['occupationId']}")
    expect(link_for_job(page, title)).to_be_visible()
    page.get_by_placeholder("Vị trí, kỹ năng, doanh nghiệp...").fill(title)
    page.get_by_role("button", name="Áp dụng lọc").click()
    expect(page.get_by_role("article").filter(has=link_for_job(page, title))).to_be_visible()
    link_for_job(page, title).click()
    expect(page.get_by_role("heading", name=title, exact=True)).to_be_visible()
    page.get_by_role("button", name="Lưu việc làm", exact=True).click()
    page.wait_for_url("**/login")
    for path in ("/jobs/recommended", "/profile/saved-jobs"):
        page.goto(WEB_URL + path)
        page.wait_for_url("**/login")
    print("PASS - Guest filtering, occupation FR-28, job detail, and login guards")


def recommendation_checks(page, target):
    title = target["title"]
    job_id = target["id"]
    page.goto(f"{WEB_URL}/recommendations")
    recommendation_link = page.locator(f'a[href="/jobs?occupationId={target["occupationId"]}"]')
    expect(recommendation_link).to_be_visible()
    recommendation_link.click()
    page.wait_for_url(f"**/jobs?occupationId={target['occupationId']}")
    expect(link_for_job(page, title)).to_be_visible()

    page.goto(f"{WEB_URL}/jobs/recommended")
    card = job_card(page, title)
    card.get_by_role("button", name="Lưu việc làm", exact=True).click()
    card.get_by_role("button", name="Đã lưu", exact=True).click()
    expect(card.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()

    # Force the two rare states at the browser boundary. SUCCESS and
    # INSUFFICIENT_PROFILE are returned by the real isolated backend.
    for status, heading in (
        ("NO_MATCH", "Chưa tìm thấy việc làm khớp với hồ sơ hiện tại"),
        ("NO_ACTIVE_JOBS", "Chưa có tin tuyển dụng đang hoạt động"),
    ):
        page.route(RECOMMENDED, lambda route: route.fulfill(json={
            "status": status, "message": "Jobs E2E", "items": [],
        }), times=1)
        page.get_by_role("button", name="Tải lại gợi ý").click()
        expect(page.get_by_role("heading", name=heading)).to_be_visible()

    page.goto(f"{WEB_URL}/jobs/{job_id}")
    page.get_by_role("button", name="Lưu việc làm", exact=True).click()
    page.get_by_role("button", name="Đã lưu", exact=True).click()
    expect(page.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()
    print("PASS - Recommendation-card FR-28, recommendation states, and detail/recommendation toggles")


def saved_jobs_checks(page, target, admin_token):
    job_id, title = target["id"], target["title"]
    search_url = f"{WEB_URL}/jobs?" + urlencode({"keyword": title})
    save_request = re.compile(re.escape(f"{SAVED}/{job_id}") + "$")

    page.route(SAVED_LIST, lambda route: route.abort(), times=1)
    page.goto(search_url)
    card = job_card(page, title)
    card.get_by_role("button", name="Tải lại trạng thái lưu").click()
    expect(card.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()

    page.route(save_request, lambda route: route.abort(), times=1)
    card.get_by_role("button", name="Lưu việc làm", exact=True).click()
    expect(card.get_by_role("alert")).to_be_visible()
    expect(card.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()

    # Navigate to Saved Jobs while the POST is still in flight.
    writes = []
    page.route(save_request, lambda route: writes.append(route), times=1)
    with page.expect_request(lambda req: req.method == "POST" and save_request.search(req.url)):
        card.get_by_role("button", name="Lưu việc làm", exact=True).click()
    page.get_by_role("main").get_by_role("link", name="Việc làm đã lưu", exact=True).click()
    expect(page.get_by_text("Đang tải danh sách việc làm đã lưu…")).to_be_visible()
    expect(link_for_job(page, title)).to_have_count(0)
    writes[0].continue_()
    expect(link_for_job(page, title)).to_be_visible()
    expect(page.locator("a[href='/profile/saved-jobs']").filter(has_text="1").first).to_be_visible()

    # Keep a revalidation GET in flight, then return to the list via SPA navigation.
    held_gets = []
    page.get_by_role("main").get_by_role("link", name="Tìm thêm việc làm").click()
    page.route(SAVED_LIST, lambda route: held_gets.append(route), times=1)
    with page.expect_request(lambda req: req.method == "GET" and SAVED_LIST.search(req.url)):
        page.get_by_role("main").get_by_role("link", name="Việc làm đã lưu", exact=True).click()
    page.get_by_role("main").get_by_role("link", name="Tìm thêm việc làm").click()
    card = job_card(page, title)
    expect(card.get_by_role("button", name="Đang kiểm tra...")).to_be_disabled()
    held_gets[0].continue_()
    expect(card.get_by_role("button", name="Đã lưu", exact=True)).to_be_enabled()
    card.get_by_role("button", name="Đã lưu", exact=True).click()
    expect(card.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()
    expect(page.locator("a[href='/profile/saved-jobs']").filter(has_text="1")).to_have_count(0)
    card.get_by_role("button", name="Lưu việc làm", exact=True).click()
    expect(card.get_by_role("button", name="Đã lưu", exact=True)).to_be_enabled()

    decision = f"/api/v1/admin/moderation/jobs/{job_id}/decision"
    status, _ = api("POST", decision, admin_token, {"action": "HIDE", "reason": "Jobs E2E fixture"})
    assert status == 200, f"Fixture hide failed: {status}"
    try:
        page.get_by_role("main").get_by_role("link", name="Việc làm đã lưu", exact=True).click()
        expect(page.get_by_text("Tin tuyển dụng không còn khả dụng", exact=True)).to_be_visible()
        expect(link_for_job(page, title)).to_have_count(0)
    finally:
        status, _ = api("POST", decision, admin_token, {"action": "APPROVE"})
        assert status == 200, f"Fixture reapproval failed: {status}"
    page.get_by_role("main").get_by_role("link", name="Tìm thêm việc làm").click()
    page.get_by_role("main").get_by_role("link", name="Việc làm đã lưu", exact=True).click()
    expect(link_for_job(page, title)).to_be_visible()
    print("PASS - Save badge, network failures, concurrent navigation, and moderation revalidation")


def switch_account(page, run_id, title):
    page.get_by_role("button", name="Đăng xuất", exact=True).first.click()
    page.goto(f"{WEB_URL}/profile/saved-jobs")
    page.wait_for_url("**/login")
    page.get_by_label("Email", exact=True).fill(f"jobs-e2e-other-{run_id}@demo.invalid")
    page.get_by_label("Mật khẩu", exact=True).fill(os.environ["W4_DEMO_CANDIDATE_PASSWORD"])
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.wait_for_url("**/profile/saved-jobs")
    expect(page.get_by_role("heading", name="Bạn chưa lưu tin tuyển dụng nào")).to_be_visible()
    expect(link_for_job(page, title)).to_have_count(0)
    page.goto(f"{WEB_URL}/jobs/recommended")
    expect(page.get_by_role("heading", name="Cần bổ sung dữ liệu hồ sơ để gợi ý việc làm")).to_be_visible()
    print("PASS - Same-tab account switch isolates saves and renders insufficient profile")


def main():
    run_id = fixture_id()
    target = fixture_job(run_id)
    assert target["occupationId"], "Job fixture must link to an occupation"
    candidate = fixture_session(run_id, "candidate")
    admin_token = fixture_session(run_id, "admin")["accessToken"]
    errors = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            guest = browser.new_page(viewport={"width": 1440, "height": 900})
            guest.on("pageerror", lambda error: errors.append(str(error)))
            guest_checks(guest, target)
            guest.close()

            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on("pageerror", lambda error: errors.append(str(error)))
            sign_in(page, candidate)
            recommendation_checks(page, target)
            saved_jobs_checks(page, target, admin_token)
            switch_account(page, run_id, target["title"])

            for width in (768, 390):
                page.set_viewport_size({"width": width, "height": 900})
                page.goto(f"{WEB_URL}/jobs/{target['id']}")
                expect(page.get_by_role("heading", name=target["title"], exact=True)).to_be_visible()
                expect(page.get_by_role("button", name="Lưu việc làm", exact=True)).to_be_enabled()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            browser.close()
        assert not errors, f"Uncaught browser errors: {json.dumps(errors, ensure_ascii=False)}"
    finally:
        status, _ = api("DELETE", f"{SAVED}/{target['id']}", candidate["accessToken"])
        assert status == 204, f"Fixture save cleanup failed: {status}"
    print("PASS - Desktop, tablet, mobile and uncaught browser error checks")


if __name__ == "__main__":
    main()
