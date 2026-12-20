#!/usr/bin/env python3
"""
UC-21 to UC-24 end-to-end smoke verification against a running Docker Compose stack.
Uses Python standard library only.
"""

import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:8080")
CHECKS = 0


def check(name, condition):
    global CHECKS
    if not condition:
        raise AssertionError(f"FAIL - {name}")
    CHECKS += 1
    print(f"PASS {CHECKS:02d} - {name}", flush=True)


def api(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    data = None
    if token:
        headers["Authorization"] = "Bearer " + token
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"

    req = Request(BASE_URL + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=20) as resp:
            raw = resp.read()
            status = resp.status
    except HTTPError as err:
        raw = err.read()
        status = err.code
    except URLError as err:
        raise RuntimeError(f"Backend unavailable at {BASE_URL}: {err.reason}") from err

    try:
        body = json.loads(raw.decode("utf-8")) if raw else None
    except (ValueError, UnicodeDecodeError):
        body = None
    return status, body


def login(email, password):
    status, body = api("POST", "/api/v1/auth/login", payload={"email": email, "password": password})
    check(f"Login {email}", status == 200 and body and body.get("accessToken"))
    return body["accessToken"]


def main():
    cand_pw = os.environ.get("W4_DEMO_CANDIDATE_PASSWORD", "")
    admin_pw = os.environ.get("W4_DEMO_ADMIN_PASSWORD", "")
    if not cand_pw or not admin_pw:
        print("Missing W4_DEMO_CANDIDATE_PASSWORD / W4_DEMO_ADMIN_PASSWORD", file=sys.stderr)
        return 1

    # UC-21: Public search & filters
    status, jobs_page = api("GET", "/api/v1/jobs")
    check("Public GET /api/v1/jobs returns 200", status == 200 and isinstance(jobs_page.get("content"), list))
    titles = [j["title"] for j in jobs_page["content"]]
    check("Seeded evergreen job is visible", len(jobs_page["content"]) >= 1)
    check("Closed demo job is excluded", "Closed Backend Position (Demo)" not in titles)
    check("Expired demo job is excluded", "Expired Frontend Position (Demo)" not in titles)

    status, legacy_jobs = api("GET", "/api/v1/public/recruitment/jobs")
    legacy_titles = [j["title"] for j in (legacy_jobs or [])]
    check("Legacy endpoint returns 200 and excludes CLOSED/expired",
          status == 200 and "Closed Backend Position (Demo)" not in legacy_titles
          and "Expired Frontend Position (Demo)" not in legacy_titles)

    status, filters = api("GET", "/api/v1/jobs/filters")
    check("Public GET /api/v1/jobs/filters returns 200", status == 200 and len(filters.get("companies", [])) >= 1)

    status, bad_status = api("GET", "/api/v1/jobs?status=CLOSED")
    check("Non-active status filter rejected with 400", status == 400)

    # UC-22: Detail & malformed ID
    first_job_id = jobs_page["content"][0]["id"]
    status, detail = api("GET", f"/api/v1/jobs/{first_job_id}")
    check("Public job detail returns 200 without private fields",
          status == 200 and "taxCode" not in detail.get("company", {})
          and "contactEmail" not in detail.get("company", {})
          and "moderationStatus" not in detail)

    status, bad_id = api("GET", "/api/v1/jobs/abc")
    check("Guest malformed ID returns 400 INVALID_JOB_ID",
          status == 400 and bad_id and bad_id.get("error") == "INVALID_JOB_ID")

    # UC-23: Recommendations auth & response wrapper
    status, _ = api("GET", "/api/v1/jobs/recommended")
    check("Guest GET /api/v1/jobs/recommended returns 401", status == 401)

    cand_token = login("w4-demo-candidate@demo.invalid", cand_pw)
    admin_token = login("w4-demo-admin@demo.invalid", admin_pw)

    status, _ = api("GET", "/api/v1/jobs/recommended", token=admin_token)
    check("Admin GET /api/v1/jobs/recommended returns 403", status == 403)

    status, recs = api("GET", "/api/v1/jobs/recommended", token=cand_token)
    check("Candidate GET /api/v1/jobs/recommended returns valid wrapper",
          status == 200 and recs and recs.get("status") in {"SUCCESS", "NO_MATCH", "INSUFFICIENT_PROFILE", "NO_ACTIVE_JOBS"})

    # UC-24: Save, list, idempotent delete
    status, saved = api("POST", f"/api/v1/profile/saved-jobs/{first_job_id}", token=cand_token)
    check("Candidate saves eligible job", status == 200 and saved and saved.get("available") is True)

    status, saved_list = api("GET", "/api/v1/profile/saved-jobs", token=cand_token)
    check("Saved job appears in owner list",
          status == 200 and any(item["jobId"] == first_job_id for item in (saved_list or [])))

    status, _ = api("DELETE", f"/api/v1/profile/saved-jobs/{first_job_id}", token=cand_token)
    check("First DELETE returns 204", status == 204)

    status, _ = api("DELETE", f"/api/v1/profile/saved-jobs/{first_job_id}", token=cand_token)
    check("Repeated DELETE is idempotent (204)", status == 204)

    print(f"ALL {CHECKS} UC-21..24 E2E CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
