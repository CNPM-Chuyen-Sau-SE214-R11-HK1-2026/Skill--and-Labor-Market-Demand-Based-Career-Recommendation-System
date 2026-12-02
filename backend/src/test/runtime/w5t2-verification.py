"""Independent HTTP/fault verification; only the disposable verification Compose project."""
import importlib.util
import json
import os
from pathlib import Path
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
spec = importlib.util.spec_from_file_location("week4", ROOT / "scripts/test-week4-e2e.py")
e2e = importlib.util.module_from_spec(spec)
spec.loader.exec_module(e2e)
e2e.BASE_URL = "http://127.0.0.1:8183"
RESULTS = []


def check(name, valid, actual=None):
    RESULTS.append({"name": name, "passed": bool(valid), "actual": actual})
    print(("PASS " if valid else "FAIL ") + name + " " + json.dumps(actual, ensure_ascii=True), flush=True)


def wait_ready(token=None):
    deadline = time.monotonic() + 150
    while time.monotonic() < deadline:
        try:
            status, _ = e2e.api("GET", "/api/v1/profile/saved-occupations" if token else "/api/health", token)
            if status == 200:
                return
        except (RuntimeError, OSError):
            pass
        time.sleep(2)
    raise TimeoutError("Verification backend did not recover within 150 seconds")


def main():
    assert os.environ.get("COMPOSE_PROJECT_NAME") == "career-w5t2-verify", "Refuse to interrupt another project"
    assert "compose.verify.yml" in os.environ.get("COMPOSE_FILE", ""), "Explicit isolated Compose override required"
    api, sql = e2e.api, e2e.database_sql
    prefix = "verify-w5-" + uuid.uuid4().hex
    password = "VerifyW5!" + uuid.uuid4().hex
    emails = [prefix + suffix + "@test.invalid" for suffix in ("a", "b", "admin")]
    pg_stopped = False
    try:
        wait_ready()
        identities = []
        for email in emails:
            status, _ = api("POST", "/api/v1/auth/register", payload={
                "email": email, "password": password, "fullName": "Isolated verification"})
            assert status == 201, "Fixture registration failed"
            status, login = api("POST", "/api/v1/auth/login", payload={"email": email, "password": password})
            assert status == 200, "Fixture login failed"
            identities.append(login)
        a, b = (item["accessToken"] for item in identities[:2])
        a_id, b_id, admin_id = (item["user"]["id"] for item in identities)
        sql(f"UPDATE users SET role = 'ROLE_ADMIN' WHERE id = {admin_id}")
        status, login = api("POST", "/api/v1/auth/login", payload={"email": emails[2], "password": password})
        assert status == 200
        admin = login["accessToken"]
        status, catalogue = api("GET", "/api/v1/occupations?size=2")
        assert status == 200 and len(catalogue["content"]) >= 2
        first, second = (row["id"] for row in catalogue["content"][:2])
        path = "/api/v1/profile/saved-occupations"
        target = path + "/" + str(first)
        status, body = api("GET", path, a)
        check("Empty list without CandidateProfile", status == 200 and body == [], body)
        status, created = api("POST", target, a)
        check("Save and exact safe fields", status == 200 and set(created) == {
            "occupationId", "occupationCode", "occupationTitle", "industry", "savedAt"}, created)
        status, body = api("POST", target, a)
        check("Idempotent save preserves timestamp", status == 200 and body == created, body)
        with ThreadPoolExecutor(max_workers=8) as pool:
            replies = list(pool.map(lambda _: api("POST", path + "/" + str(second), a), range(8)))
        count = int(sql(f"SELECT COUNT(*) FROM saved_occupations WHERE user_id={a_id} AND occupation_id={second}"))
        check("Eight concurrent first saves produce one row", all(s == 200 and v == replies[0][1] for s, v in replies)
              and count == 1, {"statuses": [s for s, _ in replies], "rows": count})
        status, body = api("GET", path + f"?userId={a_id}", b)
        check("Owner query cannot override authentication", status == 200 and body == [], body)
        status, body = api("DELETE", target, b)
        check("IDOR delete denied", status == 404 and body["error"] == "SAVED_OCCUPATION_NOT_FOUND", body)
        check("IDOR leaves two owner rows", int(sql(f"SELECT COUNT(*) FROM saved_occupations WHERE user_id={a_id}")) == 2)
        for method in ("POST", "DELETE"):
            for value in ("abc", "0", "-1", "9223372036854775808", "1.5"):
                status, body = api(method, path + "/" + value, a)
                check(method + " invalid ID " + value, status == 400 and body["error"] == "INVALID_SAVED_OCCUPATION_REQUEST", status)
        status, body = api("POST", path + "/9223372036854775807", a)
        check("Missing occupation returns 404", status == 404 and body["error"] == "OCCUPATION_NOT_FOUND", body)
        for token, label, expected in ((None, "anonymous", 401), ("invalid.jwt", "invalid token", 401), (admin, "admin", 403)):
            for method in ("GET", "POST", "DELETE"):
                status, _ = api(method, path if method == "GET" else target, token)
                check(label + " " + method, status == expected, status)
        status, body = api("PUT", target, a)
        check("Unsupported method 405", status == 405, body)
        status, body = api("POST", target, a, {"userId": b_id})
        check("Profile contract rejects unsupported owner body", status == 400 and body.get("error") == "INVALID_SAVED_OCCUPATION_REQUEST",
              {"status": status, "response": body})
        check("Unexpected owner body cannot write another owner", int(sql(
            f"SELECT COUNT(*) FROM saved_occupations WHERE user_id={b_id}")) == 0)
        for query in ("page=abc", "size=abc", "active=invalid", "page=21474837&size=100", "size=0", "size=101"):
            status, body = api("GET", "/api/v1/admin/users?" + query, admin)
            check("Admin validation " + query, status == 400, body)
        for suffix in ("status", "role"):
            status, body = api("PATCH", "/api/v1/admin/users/abc/" + suffix, admin,
                               {"active": False} if suffix == "status" else {"role": "ROLE_ADMIN"})
            check("Admin invalid path " + suffix, status == 400 and body["error"] == "INVALID_ADMIN_REQUEST", body)
        for suffix, payload, code in (("status", {"active": False}, "SELF_DEACTIVATION_NOT_ALLOWED"),
                                      ("role", {"role": "ROLE_CANDIDATE"}, "SELF_ROLE_DOWNGRADE_NOT_ALLOWED")):
            status, body = api("PATCH", f"/api/v1/admin/users/{admin_id}/" + suffix, admin, payload)
            check("Admin self-protection " + suffix, status == 400 and body["error"] == code, body)
        status, body = api("PATCH", f"/api/v1/admin/users/{b_id}/status", admin, {"active": False})
        check("Deactivate fixture candidate", status == 200 and not body["active"], status)
        status, _ = api("POST", target, b)
        check("Deactivated candidate old token revoked", status == 401, status)
        status, _ = api("PATCH", f"/api/v1/admin/users/{b_id}/status", admin, {"active": True})
        check("Reactivate fixture candidate", status == 200, status)
        for query in ("", "?email=", "?email=%20%20", "?role=ROLE_ADMIN", "?active=false", "?email=" + prefix.upper()):
            status, body = api("GET", "/api/v1/admin/users" + query, admin)
            check("Admin real nullable filter " + (query or "default"), status == 200
                  and (not query.endswith(prefix.upper()) or body["totalElements"] == 3),
                  {"status": status, "totalElements": body.get("totalElements")})
        status, stats = api("GET", "/api/v1/admin/stats", admin)
        for key, table in {"totalUsers": "users", "totalProfiles": "candidate_profiles", "totalOccupations": "occupations",
                           "totalSkills": "skills", "totalLmiRecords": "market_demand_indicators",
                           "totalRecommendationLogs": "recommendation_logs"}.items():
            actual = int(sql("SELECT COUNT(*) FROM " + table))
            check("Stats reconcile " + key, status == 200 and stats[key] == actual, {"api": stats[key], "sql": actual})
        status, before = api("GET", path, a)
        assert status == 200 and len(before) == 2
        e2e.docker("restart", "backend")
        wait_ready(a)
        status, after = api("GET", path, a)
        check("Backend restart preserves rows, order, timestamp and JWT", status == 200 and after == before, after)
        e2e.docker("stop", "postgres")
        pg_stopped = True
        for endpoint, token in ((path, a), ("/api/v1/admin/stats", admin), ("/api/v1/occupations", None)):
            status, body = api("GET", endpoint, token)
            safe = not any(s in json.dumps(body).lower() for s in ("jdbc:", "psqlexception", "select ", "stacktrace", "password"))
            expected = 503 if token else 500
            check("Database outage " + endpoint, status == expected and safe and body.get("path") == endpoint,
                  {"status": status, "response": body})
        status, body = api("GET", "/api/health")
        print("OBSERVE health during database outage " + json.dumps({"status": status, "response": body}), flush=True)
        e2e.docker("start", "postgres")
        pg_stopped = False
        wait_ready(a)
        status, after = api("GET", path, a)
        check("PostgreSQL restart recovers and preserves state", status == 200 and after == before, after)
        status, _ = api("DELETE", target, a)
        check("Delete 204 after recovery", status == 204, status)
        status, body = api("GET", path, a)
        check("Delete is durable on reload", status == 200 and len(body) == 1 and body[0]["occupationId"] == second, body)
    finally:
        if pg_stopped:
            e2e.docker("start", "postgres")
            wait_ready()
        for email in emails:
            sql("DELETE FROM users WHERE email='" + email + "'")
        remaining = int(sql("SELECT COUNT(*) FROM users WHERE email LIKE '" + prefix + "%@test.invalid'"))
        check("Fixture cleanup", remaining == 0, remaining)
        output = Path(os.environ["W5_VERIFY_OUTPUT"])
        output.write_text(json.dumps(RESULTS, ensure_ascii=False, indent=2), encoding="utf-8")
    return 1 if any(not row["passed"] for row in RESULTS) else 0


if __name__ == "__main__":
    sys.exit(main())
