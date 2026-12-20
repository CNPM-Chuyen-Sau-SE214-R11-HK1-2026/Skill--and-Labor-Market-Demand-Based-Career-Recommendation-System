#!/usr/bin/env python3
"""
UC-21 to UC-24 end-to-end smoke verification against a running Docker Compose stack.
Load jobs-e2e-fixture.sql in a disposable database and set E2E_JOB_RUN_ID
to the same UUID passed to psql as run_id. Uses Python standard library only.
"""

from jobs_e2e_support import api, fixture_id, fixture_job, fixture_session

CHECKS = 0


def check(name, condition):
    global CHECKS
    if not condition:
        raise AssertionError(f"FAIL - {name}")
    CHECKS += 1
    print(f"PASS {CHECKS:02d} - {name}", flush=True)


def main():
    run_id = fixture_id()
    target = fixture_job(run_id)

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
    job_id = target["id"]
    status, detail = api("GET", f"/api/v1/jobs/{job_id}")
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

    cand_token = fixture_session(run_id, "candidate")["accessToken"]
    admin_token = fixture_session(run_id, "admin")["accessToken"]

    status, _ = api("GET", "/api/v1/jobs/recommended", token=admin_token)
    check("Admin GET /api/v1/jobs/recommended returns 403", status == 403)

    status, recs = api("GET", "/api/v1/jobs/recommended", token=cand_token)
    check("Candidate GET /api/v1/jobs/recommended returns valid wrapper",
          status == 200 and recs and recs.get("status") in {"SUCCESS", "NO_MATCH", "INSUFFICIENT_PROFILE", "NO_ACTIVE_JOBS"})

    # UC-24: Save, list, idempotent delete
    saved_jobs_path = "/api/v1/profile/saved-jobs"
    saved_job_path = f"{saved_jobs_path}/{job_id}"
    try:
        status, saved = api("POST", saved_job_path, token=cand_token)
        check("Candidate saves eligible job", status == 200 and saved and saved.get("available") is True)

        status, saved_list = api("GET", saved_jobs_path, token=cand_token)
        check("Saved job appears in owner list",
              status == 200 and any(item["jobId"] == job_id for item in (saved_list or [])))

        status, _ = api("DELETE", saved_job_path, token=cand_token)
        check("First DELETE returns 204", status == 204)
    finally:
        status, _ = api("DELETE", saved_job_path, token=cand_token)
        assert status == 204, f"Fixture cleanup failed: {status}"
    check("Repeated DELETE is idempotent (204)", status == 204)

    print(f"ALL {CHECKS} UC-21..24 E2E CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
