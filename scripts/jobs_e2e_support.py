"""API client and test-owned fixture lookup shared by the jobs E2E suites."""

import json
import os
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from uuid import UUID

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def api(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    data = None
    if token:
        headers["Authorization"] = "Bearer " + token
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    request = Request(BASE_URL + path, data=data, headers=headers, method=method)
    try:
        with urlopen(request, timeout=20) as response:
            status, raw = response.status, response.read()
    except HTTPError as error:
        status, raw = error.code, error.read()
    try:
        return status, json.loads(raw) if raw else None
    except (ValueError, UnicodeDecodeError):
        return status, None


def fixture_id():
    return str(UUID(os.environ["E2E_JOB_RUN_ID"]))


def fixture_job(run_id):
    title = f"Jobs E2E {run_id}"
    status, page = api("GET", "/api/v1/jobs?" + urlencode({"keyword": title}))
    matches = [job for job in (page or {}).get("content", []) if job["title"] == title]
    assert status == 200 and len(matches) == 1, "Load the run's job fixture on the isolated database"
    return matches[0]


def fixture_session(run_id, actor):
    password_role = "ADMIN" if actor == "admin" else "CANDIDATE"
    status, session = api("POST", "/api/v1/auth/login", payload={
        "email": f"jobs-e2e-{actor}-{run_id}@demo.invalid",
        "password": os.environ[f"W4_DEMO_{password_role}_PASSWORD"],
    })
    assert status == 200 and session and session.get("accessToken"), f"Fixture login failed for {actor}"
    return session
