
#!/usr/bin/env python3
"""W4-T6 - Full Docker E2E tests.

Tests demo accounts, recommendations, Admin Users/Stats
and Admin Taxonomy CRUD. Python standard library only.

Only run against the local Docker development environment.
Temporary records are cleaned up after testing.
"""

import json
import os
import subprocess
import sys
import uuid
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

BASE_URL = "http://127.0.0.1:8080"
ROOT = Path(__file__).resolve().parent.parent
CHECKS = 0


def check(name, condition):
    global CHECKS

    if not condition:
        raise AssertionError("FAIL - " + name)

    CHECKS += 1
    print(f"PASS {CHECKS:02d} - {name}", flush=True)


def api(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    data = None

    if token:
        headers["Authorization"] = "Bearer " + token

    if payload is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
        data = json.dumps(payload).encode("utf-8")

    request = Request(
        BASE_URL + path,
        data=data,
        headers=headers,
        method=method
    )

    try:
        with urlopen(request, timeout=20) as response:
            status = response.status
            raw = response.read()

    except HTTPError as error:
        status = error.code
        raw = error.read()

    except URLError as error:
        raise RuntimeError(
            "Backend localhost:8080 unavailable: "
            + str(error.reason)
        ) from error

    try:
        body = json.loads(raw.decode("utf-8")) if raw else None
    except (UnicodeDecodeError, ValueError):
        body = None

    return status, body


def expect_status(name, result, expected):
    status, data = result

    if status != expected:
        raise AssertionError(
            f"FAIL - {name}: expected HTTP {expected}, "
            f"got {status}; response={str(data)[:250]}"
        )

    check(name, True)
    return data


def docker(*args):
    process = subprocess.run(
        ["docker", "compose", *args],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False
    )

    if process.returncode:
        message = process.stderr or process.stdout
        raise RuntimeError("Docker failed: " + message[:450])

    return process.stdout.strip()


def database_sql(sql):
    user = docker(
        "exec", "-T", "postgres", "printenv", "POSTGRES_USER"
    )

    database = docker(
        "exec", "-T", "postgres", "printenv", "POSTGRES_DB"
    )

    if not user or not database:
        raise RuntimeError("Missing PostgreSQL environment")

    return docker(
        "exec", "-T", "postgres",
        "psql", "-X", "-qAt",
        "-v", "ON_ERROR_STOP=1",
        "-U", user,
        "-d", database,
        "-c", sql
    )


def verify_test_email(email):
    """Confirm a newly registered test user using only the local Mailpit inbox."""
    import re
    from time import sleep

    def inbox(path):
        with urlopen("http://127.0.0.1:18025/api/v1/" + path, timeout=5) as response:
            return json.load(response)

    for _ in range(20):
        for message in inbox("messages")["messages"]:
            if any(to["Address"] == email for to in message["To"]):
                text = inbox("message/" + message["ID"])["Text"]
                code = re.search(r"(?<![0-9])[0-9]{8}(?![0-9])", text)
                if not code:
                    raise AssertionError("Verification email missing code")
                expect_status("Verify temporary account", api(
                    "POST", "/api/v1/auth/confirm",
                    payload={"email": email, "code": code.group(), "reset": False}
                ), 200)
                return
        sleep(0.25)
    raise AssertionError("No verification email received in local Mailpit")


def login(email, password, role):
    body = expect_status(
        f"{role} login HTTP 200",
        api(
            "POST",
            "/api/v1/auth/login",
            payload={
                "email": email,
                "password": password
            }
        ),
        200
    )

    check(
        f"{role} JWT and role",
        isinstance(body, dict)
        and bool(body.get("accessToken"))
        and body.get("user", {}).get("role") == role
    )

    return body


def test_baseline(candidate_token, admin_token):
    print("===== STAGE 3: PROFILE AND SKILLS =====")

    profile = expect_status(
        "Candidate profile HTTP 200",
        api("GET", "/api/v1/profile", candidate_token),
        200
    )

    check(
        "Candidate profile seeded",
        isinstance(profile, dict)
        and bool(profile.get("headline"))
    )

    skills = expect_status(
        "Candidate skills HTTP 200",
        api("GET", "/api/v1/profile/skills", candidate_token),
        200
    )

    codes = (
        {
            item.get("skillCode")
            for item in skills
            if isinstance(item, dict)
        }
        if isinstance(skills, list)
        else set()
    )

    check(
        "Candidate has 6 seeded skills",
        len(codes) >= 6 and "SK-JAVA" in codes
    )

    print("===== STAGE 4: OCCUPATIONS =====")

    occupations = expect_status(
        "Occupations HTTP 200",
        api("GET", "/api/v1/occupations?page=0&size=20"),
        200
    )

    items = (
        occupations.get("content", [])
        if isinstance(occupations, dict)
        else []
    )

    check(
        "At least 10 occupations",
        isinstance(items, list) and len(items) >= 10
    )

    print("===== STAGE 5: RECOMMENDATIONS =====")

    recs = expect_status(
        "Recommendations HTTP 200",
        api(
            "GET",
            "/api/v1/recommendations?limit=10",
            candidate_token
        ),
        200
    )

    check(
        "Recommendations non-empty",
        isinstance(recs, list) and bool(recs)
    )

    top = recs[0]

    occupation_id = (
        top.get("occupationId")
        if isinstance(top, dict)
        else None
    )

    check(
        "Recommendation ID and score valid",
        isinstance(occupation_id, int)
        and occupation_id > 0
        and isinstance(top.get("finalScore"), (int, float))
        and 0 <= top["finalScore"] <= 100
    )

    print("===== STAGE 6: SKILL GAP =====")

    gap = expect_status(
        "Skill Gap HTTP 200",
        api(
            "GET",
            f"/api/v1/recommendations/{occupation_id}/skill-gap",
            candidate_token
        ),
        200
    )

    check(
        "Skill Gap occupation matches",
        isinstance(gap, dict)
        and gap.get("occupationId") == occupation_id
    )

    check(
        "Skill Gap categories present",
        isinstance(gap, dict)
        and all(
            isinstance(gap.get(key), list)
            for key in (
                "matchedSkills",
                "missingEssentialSkills",
                "missingOptionalSkills"
            )
        )
    )

    print("===== STAGE 7: ADMIN LMI IMPORT =====")

    region = "W4E2E" + uuid.uuid4().hex[:8].upper()
    snapshot = "2026-10-01"

    item = {
        "occupationCode": "SOC-15-1252",
        "region": region,
        "demandScore": 97.3,
        "growthRatePct": 17.5,
        "openJobPostingsCount": 123,
        "competitiveIndex": 2.3,
        "snapshotDate": snapshot
    }

    endpoint = "/api/v1/admin/lmi/import"
    payload = {"items": [item]}

    expect_status(
        "Anonymous LMI import HTTP 401",
        api("POST", endpoint, payload=payload),
        401
    )

    expect_status(
        "Candidate LMI import HTTP 403",
        api("POST", endpoint, candidate_token, payload),
        403
    )

    try:
        result = expect_status(
            "Admin LMI import HTTP 200",
            api("POST", endpoint, admin_token, payload),
            200
        )

        check(
            "LMI inserted",
            isinstance(result, dict)
            and result.get("totalRecordsProcessed") == 1
            and result.get("recordsInserted") == 1
        )

        stored = database_sql(
            "SELECT demand_score "
            "FROM market_demand_indicators "
            f"WHERE region = '{region}' "
            f"AND snapshot_date = DATE '{snapshot}';"
        )

        check(
            "LMI persisted in PostgreSQL",
            abs(float(stored) - 97.3) < 0.01
        )

        item["demandScore"] = 92.2

        result = expect_status(
            "Admin LMI upsert HTTP 200",
            api("POST", endpoint, admin_token, payload),
            200
        )

        check(
            "LMI updated",
            isinstance(result, dict)
            and result.get("recordsUpdated") == 1
        )

        stored = database_sql(
            "SELECT demand_score "
            "FROM market_demand_indicators "
            f"WHERE region = '{region}' "
            f"AND snapshot_date = DATE '{snapshot}';"
        )

        check(
            "LMI update persisted",
            abs(float(stored) - 92.2) < 0.01
        )

    finally:
        database_sql(
            "DELETE FROM market_demand_indicators "
            f"WHERE region = '{region}' "
            f"AND snapshot_date = DATE '{snapshot}';"
        )

        print("Temporary LMI cleaned.")


def test_admin(candidate_token, admin_token, admin_id):
    print("===== STAGE 8: ADMIN USERS AND STATS (W4-T2) =====")

    users_path = "/api/v1/admin/users"
    stats_path = "/api/v1/admin/stats"

    expect_status(
        "Anonymous admin users denied",
        api("GET", users_path),
        401
    )

    expect_status(
        "Candidate admin users denied",
        api("GET", users_path, candidate_token),
        403
    )

    expect_status(
        "Candidate admin stats denied",
        api("GET", stats_path, candidate_token),
        403
    )

    users = expect_status(
        "Admin lists users",
        api("GET", users_path + "?page=0&size=20", admin_token),
        200
    )

    check(
        "Admin users response is paginated",
        isinstance(users, dict)
        and isinstance(users.get("content"), list)
        and users.get("totalElements", 0) >= 2
    )

    stats_before = expect_status(
        "Admin reads statistics",
        api("GET", stats_path, admin_token),
        200
    )

    count_fields = (
        "totalUsers",
        "totalProfiles",
        "totalOccupations",
        "totalSkills",
        "totalLmiRecords",
        "totalRecommendationLogs"
    )

    check(
        "Admin statistics have valid counts",
        isinstance(stats_before, dict)
        and all(
            isinstance(stats_before.get(key), int)
            and stats_before[key] >= 0
            for key in count_fields
        )
    )

    expect_status(
        "Admin rejects invalid page size",
        api("GET", users_path + "?size=101", admin_token),
        400
    )

    expect_status(
        "Admin prevents self-deactivation",
        api(
            "PATCH",
            f"{users_path}/{admin_id}/status",
            admin_token,
            {"active": False}
        ),
        400
    )

    expect_status(
        "Admin prevents self-demotion",
        api(
            "PATCH",
            f"{users_path}/{admin_id}/role",
            admin_token,
            {"role": "ROLE_CANDIDATE"}
        ),
        400
    )

    marker = uuid.uuid4().hex[:12]

    email = f"w4-e2e-{marker}@example.invalid"
    occ_code = "W4-E2E-OCC-" + marker.upper()
    skill_code = "W4-E2E-SK-" + marker.upper()

    try:
        created_user = expect_status(
            "Register temporary candidate",
            api(
                "POST",
                "/api/v1/auth/register",
                payload={
                    "email": email,
                    "password": "W4TempUser!2026",
                    "fullName": "W4 E2E Temporary"
                }
            ),
            201
        )

        user_id = (
            created_user.get("id")
            if isinstance(created_user, dict)
            else None
        )

        check(
            "Temporary user ID valid",
            isinstance(user_id, int) and user_id > 0
        )

        filtered = expect_status(
            "Admin filters users by email",
            api(
                "GET",
                users_path + "?email=" + quote(email, safe=""),
                admin_token
            ),
            200
        )

        check(
            "Admin finds temporary user",
            isinstance(filtered, dict)
            and any(
                user.get("id") == user_id
                and user.get("email") == email
                for user in filtered.get("content", [])
                if isinstance(user, dict)
            )
        )

        stats_after = expect_status(
            "Admin statistics after registration",
            api("GET", stats_path, admin_token),
            200
        )

        check(
            "Admin totalUsers reflects new user",
            stats_after.get("totalUsers", 0)
            >= stats_before["totalUsers"] + 1
        )

        response = expect_status(
            "Admin disables temporary user",
            api(
                "PATCH",
                f"{users_path}/{user_id}/status",
                admin_token,
                {"active": False}
            ),
            200
        )

        check(
            "Temporary user is inactive",
            response.get("active") is False
        )

        response = expect_status(
            "Admin re-enables temporary user",
            api(
                "PATCH",
                f"{users_path}/{user_id}/status",
                admin_token,
                {"active": True}
            ),
            200
        )

        check(
            "Temporary user is active",
            response.get("active") is True
        )

        response = expect_status(
            "Admin changes temporary role",
            api(
                "PATCH",
                f"{users_path}/{user_id}/role",
                admin_token,
                {"role": "ROLE_ADMIN"}
            ),
            200
        )

        check(
            "Temporary role is ADMIN",
            response.get("role") == "ROLE_ADMIN"
        )

        response = expect_status(
            "Admin restores temporary role",
            api(
                "PATCH",
                f"{users_path}/{user_id}/role",
                admin_token,
                {"role": "ROLE_CANDIDATE"}
            ),
            200
        )

        check(
            "Temporary role restored",
            response.get("role") == "ROLE_CANDIDATE"
        )

        expect_status(
            "Admin rejects unsupported role",
            api(
                "PATCH",
                f"{users_path}/{user_id}/role",
                admin_token,
                {"role": "ROLE_UNKNOWN"}
            ),
            400
        )

        print("===== STAGE 9: ADMIN TAXONOMY CRUD (W4-T3) =====")

        groups = expect_status(
            "Admin lists occupation groups",
            api(
                "GET",
                "/api/v1/admin/occupation-groups",
                admin_token
            ),
            200
        )

        check(
            "Occupation groups available",
            isinstance(groups, list) and bool(groups)
        )

        categories = expect_status(
            "Admin lists skill categories",
            api(
                "GET",
                "/api/v1/admin/skill-categories",
                admin_token
            ),
            200
        )

        check(
            "Skill categories available",
            isinstance(categories, list) and bool(categories)
        )

        expect_status(
            "Candidate cannot read admin taxonomy",
            api(
                "GET",
                "/api/v1/admin/occupation-groups",
                candidate_token
            ),
            403
        )

        expect_status(
            "Anonymous admin taxonomy denied",
            api(
                "GET",
                "/api/v1/admin/skill-categories"
            ),
            401
        )

        occ_payload = {
            "code": occ_code,
            "title": "W4 E2E Test Occupation",
            "groupId": groups[0]["id"],
            "description": "Temporary E2E occupation",
            "industry": "Software",
            "entrySalaryAvg": 10000000,
            "midSalaryAvg": 20000000
        }

        skill_payload = {
            "code": skill_code,
            "name": "W4 E2E Test Skill",
            "categoryId": categories[0]["id"],
            "skillType": "TECHNICAL",
            "description": "Temporary E2E skill"
        }

        expect_status(
            "Candidate cannot create occupation",
            api(
                "POST",
                "/api/v1/admin/occupations",
                candidate_token,
                occ_payload
            ),
            403
        )

        occupation = expect_status(
            "Admin creates occupation",
            api(
                "POST",
                "/api/v1/admin/occupations",
                admin_token,
                occ_payload
            ),
            201
        )

        occ_id = (
            occupation.get("id")
            if isinstance(occupation, dict)
            else None
        )

        check(
            "Created occupation ID/code valid",
            isinstance(occ_id, int)
            and occ_id > 0
            and occupation.get("code") == occ_code
        )

        expect_status(
            "Admin rejects duplicate occupation",
            api(
                "POST",
                "/api/v1/admin/occupations",
                admin_token,
                occ_payload
            ),
            409
        )

        expect_status(
            "Admin gets created occupation",
            api(
                "GET",
                f"/api/v1/admin/occupations/{occ_id}",
                admin_token
            ),
            200
        )

        occ_payload["title"] = "W4 E2E Updated Occupation"

        occupation = expect_status(
            "Admin updates occupation",
            api(
                "PUT",
                f"/api/v1/admin/occupations/{occ_id}",
                admin_token,
                occ_payload
            ),
            200
        )

        check(
            "Occupation title updated",
            occupation.get("title") == occ_payload["title"]
        )

        skill = expect_status(
            "Admin creates skill",
            api(
                "POST",
                "/api/v1/admin/skills",
                admin_token,
                skill_payload
            ),
            201
        )

        skill_id = (
            skill.get("id")
            if isinstance(skill, dict)
            else None
        )

        check(
            "Created skill ID/code valid",
            isinstance(skill_id, int)
            and skill_id > 0
            and skill.get("code") == skill_code
        )

        expect_status(
            "Admin rejects duplicate skill",
            api(
                "POST",
                "/api/v1/admin/skills",
                admin_token,
                skill_payload
            ),
            409
        )

        expect_status(
            "Admin gets created skill",
            api(
                "GET",
                f"/api/v1/admin/skills/{skill_id}",
                admin_token
            ),
            200
        )

        skill_payload["name"] = "W4 E2E Updated Skill"

        skill = expect_status(
            "Admin updates skill",
            api(
                "PUT",
                f"/api/v1/admin/skills/{skill_id}",
                admin_token,
                skill_payload
            ),
            200
        )

        check(
            "Skill name updated",
            skill.get("name") == skill_payload["name"]
        )

        mapping_path = (
            f"/api/v1/admin/occupations/{occ_id}/skills"
        )

        mapping_data = {
            "skillId": skill_id,
            "importanceWeight": 0.8,
            "isRequired": True
        }

        expect_status(
            "Admin rejects invalid skill weight",
            api(
                "POST",
                mapping_path,
                admin_token,
                {
                    "skillId": skill_id,
                    "importanceWeight": 1.5,
                    "isRequired": True
                }
            ),
            400
        )

        mapping = expect_status(
            "Admin assigns skill to occupation",
            api(
                "POST",
                mapping_path,
                admin_token,
                mapping_data
            ),
            201
        )

        check(
            "Occupation-skill mapping matches",
            mapping.get("occupationId") == occ_id
            and mapping.get("skillId") == skill_id
        )

        mappings = expect_status(
            "Admin lists occupation skills",
            api("GET", mapping_path, admin_token),
            200
        )

        check(
            "Mapped skill appears",
            isinstance(mappings, list)
            and any(
                item.get("skillId") == skill_id
                for item in mappings
                if isinstance(item, dict)
            )
        )

        mapping = expect_status(
            "Admin updates occupation-skill mapping",
            api(
                "PUT",
                f"{mapping_path}/{skill_id}",
                admin_token,
                {
                    "importanceWeight": 0.45,
                    "isRequired": False
                }
            ),
            200
        )

        check(
            "Mapping fields updated",
            abs(
                float(mapping.get("importanceWeight", -1)) - 0.45
            ) < 0.01
            and mapping.get("isRequired") is False
        )

        mapping = expect_status(
            "Admin upserts existing mapping",
            api(
                "POST",
                mapping_path,
                admin_token,
                mapping_data
            ),
            200
        )

        check(
            "Upsert retained same mapping",
            mapping.get("skillId") == skill_id
        )

        expect_status(
            "Admin removes skill mapping",
            api(
                "DELETE",
                f"{mapping_path}/{skill_id}",
                admin_token
            ),
            204
        )

        mappings = expect_status(
            "Admin reads mapping after deletion",
            api("GET", mapping_path, admin_token),
            200
        )

        check(
            "Mapping removed",
            isinstance(mappings, list)
            and all(
                item.get("skillId") != skill_id
                for item in mappings
                if isinstance(item, dict)
            )
        )

        expect_status(
            "Admin deletes skill",
            api(
                "DELETE",
                f"/api/v1/admin/skills/{skill_id}",
                admin_token
            ),
            204
        )

        expect_status(
            "Deleted skill returns 404",
            api(
                "GET",
                f"/api/v1/admin/skills/{skill_id}",
                admin_token
            ),
            404
        )

        expect_status(
            "Admin deletes occupation",
            api(
                "DELETE",
                f"/api/v1/admin/occupations/{occ_id}",
                admin_token
            ),
            204
        )

        expect_status(
            "Deleted occupation returns 404",
            api(
                "GET",
                f"/api/v1/admin/occupations/{occ_id}",
                admin_token
            ),
            404
        )

    finally:
        # Delete only uniquely named temporary test data.
        # This also handles partially completed tests.
        database_sql(
            "DELETE FROM occupation_skills WHERE "
            "occupation_id IN "
            f"(SELECT id FROM occupations WHERE code = '{occ_code}') "
            "OR skill_id IN "
            f"(SELECT id FROM skills WHERE code = '{skill_code}'); "
            f"DELETE FROM skills WHERE code = '{skill_code}'; "
            f"DELETE FROM occupations WHERE code = '{occ_code}'; "
            f"DELETE FROM users WHERE email = '{email}';"
        )

        print("Temporary W4 Admin data cleaned.")


def main():
    candidate_password = os.getenv(
        "W4_DEMO_CANDIDATE_PASSWORD"
    )

    admin_password = os.getenv(
        "W4_DEMO_ADMIN_PASSWORD"
    )

    if not candidate_password or not admin_password:
        raise RuntimeError(
            "Set W4_DEMO_CANDIDATE_PASSWORD "
            "and W4_DEMO_ADMIN_PASSWORD"
        )

    print("===== W4-T6: FULL E2E =====")

    print("===== STAGE 1: HEALTH =====")

    health = expect_status(
        "Backend HTTP 200",
        api("GET", "/api/health"),
        200
    )

    check(
        "Backend UP",
        isinstance(health, dict)
        and health.get("status") == "UP"
    )

    print("===== STAGE 2: AUTH =====")

    candidate = login(
        "w4-demo-candidate@demo.invalid",
        candidate_password,
        "ROLE_CANDIDATE"
    )

    admin = login(
        "w4-demo-admin@demo.invalid",
        admin_password,
        "ROLE_ADMIN"
    )

    candidate_token = candidate["accessToken"]
    admin_token = admin["accessToken"]

    identity = expect_status(
        "Candidate identity HTTP 200",
        api(
            "GET",
            "/api/v1/auth/me",
            candidate_token
        ),
        200
    )

    check(
        "Candidate identity matches",
        isinstance(identity, dict)
        and identity.get("email")
        == "w4-demo-candidate@demo.invalid"
    )

    admin_id = admin.get("user", {}).get("id")

    check(
        "Admin identity ID valid",
        isinstance(admin_id, int)
        and admin_id > 0
    )

    test_baseline(candidate_token, admin_token)

    test_admin(
        candidate_token,
        admin_token,
        admin_id
    )

    print(
        f"===== FULL W4-T6 E2E PASSED: {CHECKS} CHECKS ====="
    )


if __name__ == "__main__":
    try:
        main()

    except (
        AssertionError,
        RuntimeError,
        ValueError,
        OSError,
        TypeError,
        KeyError
    ) as error:
        print("ERROR: " + str(error), file=sys.stderr)
        sys.exit(1)
