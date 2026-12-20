"""W5-T2 smoke checks against the isolated local Docker deployment (stdlib only)."""
import importlib.util
import json
import os
from pathlib import Path
import sys
import uuid

ROOT = Path(__file__).resolve().parents[4]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("week4", ROOT / "scripts/test-week4-e2e.py")
e2e = importlib.util.module_from_spec(spec)
spec.loader.exec_module(e2e)


def main():
    if os.environ.get("COMPOSE_PROJECT_NAME") != "career-w5t2":
        raise RuntimeError("Use COMPOSE_PROJECT_NAME=career-w5t2 with the isolated local Docker project")
    api, check = e2e.api, e2e.check
    prefix = "w5t2-smoke-" + uuid.uuid4().hex
    password = "SmokeW5t2!" + uuid.uuid4().hex
    users = []
    try:
        for suffix in ("a", "b"):
            email = prefix + suffix + "@test.invalid"
            status, user = api("POST", "/api/v1/auth/register", payload={
                "email": email, "password": password, "fullName": "W5-T2 smoke"})
            check("Register candidate " + suffix, status == 201)
            users.append(email)
            e2e.verify_test_email(email)
        tokens = []
        for email in users:
            status, result = api("POST", "/api/v1/auth/login", payload={"email": email, "password": password})
            check("Login real candidate", status == 200)
            tokens.append(result["accessToken"])
        a, b = tokens
        status, result = api("GET", "/api/v1/occupations?page=0&size=2")
        check("Public occupation catalogue", status == 200 and bool(result["content"]))
        occupation_id = result["content"][0]["id"]
        path = "/api/v1/profile/saved-occupations"
        target = path + "/" + str(occupation_id)
        status, empty = api("GET", path, a)
        check("Empty bookmarks before profile creation", status == 200 and empty == [])
        status, created = api("POST", target, a)
        check("Save real occupation", status == 200 and created["occupationId"] == occupation_id)
        check("Safe summary fields", set(created) == {
            "occupationId", "occupationCode", "occupationTitle", "industry",
            "savedAt", "demandScore", "groupName", "demandRegion"})
        demand_score = created["demandScore"]
        check("Demand score is null or a number from 0 to 100",
              demand_score is None or (type(demand_score) in (int, float) and 0 <= demand_score <= 100))
        check("groupName is string or null",
              created["groupName"] is None or isinstance(created["groupName"], str))
        check("demandRegion is string or null",
              created["demandRegion"] is None or isinstance(created["demandRegion"], str))
        status, repeated = api("POST", target, a)
        check("Repeated save is identical", status == 200 and repeated == created)
        status, listed = api("GET", path, a)
        check("Read stored bookmark", status == 200 and listed == [created])
        status, other = api("GET", path, b)
        check("Other candidate has no access", status == 200 and other == [])
        status, error = api("DELETE", target, b)
        check("IDOR delete denied", status == 404 and error["error"] == "SAVED_OCCUPATION_NOT_FOUND")
        status, listed = api("GET", path, a)
        check("IDOR leaves owner state unchanged", status == 200 and listed == [created])
        status, error = api("POST", path + "/9223372036854775807", a)
        check("Missing occupation 404", status == 404 and error["error"] == "OCCUPATION_NOT_FOUND")
        for method in ("POST", "DELETE"):
            status, error = api(method, path + "/abc", a)
            check("Invalid path ID 400", status == 400 and error["error"] == "INVALID_SAVED_OCCUPATION_REQUEST")
        status, _ = api("GET", path)
        check("Anonymous denied", status == 401)
        status, _ = api("GET", "/api/v1/admin/stats", a)
        check("Candidate cannot access admin", status == 403)
        status, _ = api("DELETE", target, a)
        check("Owner can delete", status == 204)
        status, listed = api("GET", path, a)
        check("Delete persisted", status == 200 and listed == [])

        status, login = api("POST", "/api/v1/auth/login", payload={
            "email": "w4-demo-admin@demo.invalid",
            "password": os.environ["W4_DEMO_ADMIN_PASSWORD"]})
        check("Admin login", status == 200)
        admin = login["accessToken"]
        admin_id = login["user"]["id"]
        for query in ("page=abc", "size=abc", "active=invalid"):
            status, error = api("GET", "/api/v1/admin/users?" + query, admin)
            check("Admin invalid type " + query, status == 400 and error["error"] == "INVALID_ADMIN_REQUEST")
        status, error = api("PATCH", f"/api/v1/admin/users/{admin_id}/status", admin, {"active": False})
        check("Self-deactivation denied", status == 400 and error["error"] == "SELF_DEACTIVATION_NOT_ALLOWED")
        status, error = api("PATCH", f"/api/v1/admin/users/{admin_id}/role", admin, {"role": "ROLE_CANDIDATE"})
        check("Self-downgrade denied", status == 400 and error["error"] == "SELF_ROLE_DOWNGRADE_NOT_ALLOWED")
        status, stats = api("GET", "/api/v1/admin/stats", admin)
        check("Admin stats HTTP 200", status == 200)
        for key, table in {
            "totalUsers": "users", "totalProfiles": "candidate_profiles",
            "totalOccupations": "occupations", "totalSkills": "skills",
            "totalLmiRecords": "market_demand_indicators",
            "totalRecommendationLogs": "recommendation_logs"
        }.items():
            check("Stats SQL reconciliation " + key,
                  stats[key] == int(e2e.database_sql("SELECT COUNT(*) FROM " + table)))
        print(json.dumps({"checksPassed": e2e.CHECKS, "deployment": e2e.BASE_URL}))
    finally:
        for email in users:
            # Email contains only our generated hex prefix, fixed suffix and test domain.
            e2e.database_sql("DELETE FROM users WHERE email = '" + email + "'")


if __name__ == "__main__":
    main()
