#!/usr/bin/env python3
"""
Browser-level acceptance test for FR-28 navigation and SavedJobsPage revalidation (P1-01).

Verifies:
1. /occupations/{id} -> click "Xem việc làm liên quan" -> /jobs?occupationId={id} shows filtered jobs.
2. Open /jobs/{jobId} -> click "Lưu việc làm" as candidate.
3. Visit /profile/saved-jobs -> confirm job title is visible.
4. Admin hides job via /api/v1/admin/moderation/jobs/{jobId}/decision (HIDE).
5. Candidate navigates away (/jobs) and returns to /profile/saved-jobs -> confirm stale title is gone
   and "Tin tuyển dụng không còn khả dụng" is rendered.
6. Admin reapproves job (APPROVE) -> candidate navigates away and returns -> confirm title is restored.
7. Cleanup: candidate unsaves the job.
"""

import json
import os
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright

WEB_URL = os.environ.get("E2E_WEB_URL", "http://localhost:3000").rstrip("/")
API_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def api(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    data = None
    if token:
        headers["Authorization"] = "Bearer " + token
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = Request(API_URL + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=20) as resp:
            raw = resp.read()
            status = resp.status
    except HTTPError as err:
        raw = err.read()
        status = err.code
    body = json.loads(raw.decode("utf-8")) if raw else None
    return status, body


def login(email, password):
    status, body = api("POST", "/api/v1/auth/login", payload={"email": email, "password": password})
    assert status == 200 and body and body.get("accessToken"), f"Login failed for {email}: {status}"
    return body


def main():
    cand_pw = os.environ.get("W4_DEMO_CANDIDATE_PASSWORD", "")
    admin_pw = os.environ.get("W4_DEMO_ADMIN_PASSWORD", "")
    if not cand_pw or not admin_pw:
        print("Missing W4_DEMO_CANDIDATE_PASSWORD / W4_DEMO_ADMIN_PASSWORD", file=sys.stderr)
        return 1

    cand_session = login("w4-demo-candidate@demo.invalid", cand_pw)
    admin_session = login("w4-demo-admin@demo.invalid", admin_pw)
    admin_token = admin_session["accessToken"]
    cand_token = cand_session["accessToken"]

    status, jobs_page = api("GET", "/api/v1/jobs?size=50")
    assert status == 200 and jobs_page and jobs_page.get("content"), "No active jobs available"
    target = next((j for j in jobs_page["content"] if j.get("occupationId")), None)
    assert target is not None, "Expected at least one active job linked to an occupation"
    job_id = target["id"]
    job_title = target["title"]
    occ_id = target["occupationId"]

    saved_status, saved_list = api("GET", "/api/v1/profile/saved-jobs", token=cand_token)
    assert saved_status == 200 and isinstance(saved_list, list), f"Failed to read saved jobs: {saved_status}"
    initially_saved = any(item.get("jobId") == job_id for item in saved_list)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        context.add_init_script(
            "localStorage.setItem('token', "
            + json.dumps(cand_session["accessToken"])
            + "); localStorage.setItem('user', "
            + json.dumps(json.dumps(cand_session["user"]))
            + ");"
        )
        page = context.new_page()

        # 1. FR-28: Occupation detail -> "Xem việc làm liên quan" -> filtered jobs page
        page.goto(f"{WEB_URL}/occupations/{occ_id}", wait_until="networkidle")
        link = page.get_by_role("link", name="Xem việc làm liên quan")
        expect(link).to_be_visible()
        link.click()
        page.wait_for_url(f"**/jobs?occupationId={occ_id}")
        expect(page.get_by_role("link", name=job_title)).to_be_visible()

        # 2. Open job detail and save it
        page.get_by_role("link", name=job_title).click()
        page.wait_for_url(f"**/jobs/{job_id}")
        save_btn = page.get_by_role("button", name="Lưu việc làm")
        if save_btn.count() > 0:
            save_btn.click()
            expect(page.get_by_role("button", name="Đã lưu")).to_be_visible()

        try:
            # 3. Visit saved jobs -> title visible
            page.locator("a[href='/profile/saved-jobs']").first.click()
            page.wait_for_url("**/profile/saved-jobs")
            expect(page.get_by_role("link", name=job_title)).to_be_visible()

            # 4. Admin hides job -> navigate away and return -> must revalidate and redact
            s, _ = api("POST", f"/api/v1/admin/moderation/jobs/{job_id}/decision",
                       token=admin_token, payload={"action": "HIDE", "reason": "Browser revalidation test"})
            assert s == 200, f"Hide failed: {s}"
            page.goto(f"{WEB_URL}/jobs", wait_until="networkidle")
            page.locator("a[href='/profile/saved-jobs']").first.click()
            page.wait_for_url("**/profile/saved-jobs")
            expect(page.get_by_text("Tin tuyển dụng không còn khả dụng").first).to_be_visible()
            expect(page.get_by_role("link", name=job_title)).to_have_count(0)

            # 5. Admin reapproves job -> navigate away and return -> must restore title
            s, _ = api("POST", f"/api/v1/admin/moderation/jobs/{job_id}/decision",
                       token=admin_token, payload={"action": "APPROVE", "reason": "Restore after test"})
            assert s == 200, f"Approve failed: {s}"
            page.goto(f"{WEB_URL}/jobs", wait_until="networkidle")
            page.locator("a[href='/profile/saved-jobs']").first.click()
            page.wait_for_url("**/profile/saved-jobs")
            expect(page.get_by_role("link", name=job_title)).to_be_visible()
        finally:
            api("POST", f"/api/v1/admin/moderation/jobs/{job_id}/decision",
                token=admin_token, payload={"action": "APPROVE", "reason": "Ensure restored"})
            if not initially_saved:
                api("DELETE", f"/api/v1/profile/saved-jobs/{job_id}", token=cand_token)
            browser.close()

    print(f"PASS - FR-28 navigation & SavedJobs revalidation verified for occupation {occ_id} / job {job_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
