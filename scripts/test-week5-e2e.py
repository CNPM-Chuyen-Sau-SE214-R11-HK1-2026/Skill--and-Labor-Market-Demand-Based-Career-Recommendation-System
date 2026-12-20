#!/usr/bin/env python3
"""W5-T6 - E2E tests for Week 1 through Week 5.

Reuses all W4 checks, then tests W5 saved occupations,
LMI history, recommendation history, and IDOR protection.

W5-T1 Compare API is now covered by automated E2E tests.
Requires local development Docker Compose and Python 3.12+.
"""

import argparse
import importlib.util
import os
import subprocess
import sys
import uuid
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent

sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location(
    "week4", ROOT / "scripts" / "test-week4-e2e.py"
)

w4 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w4)

api = w4.api
check = w4.check
expect = w4.expect_status
database_sql = w4.database_sql


def test_lmi_history():
    print("===== W5 STAGE 1: OCCUPATIONS AND LMI HISTORY =====")

    catalog = expect(
        "W5 occupation catalog",
        api("GET", "/api/v1/occupations?page=0&size=100"),
        200
    )

    items = catalog.get("content", [])

    check(
        "W5 occupation catalog has records",
        isinstance(items, list) and bool(items)
    )

    chosen_id = None
    history = None

    for occupation in items:
        occupation_id = occupation["id"]

        response = expect(
            "LMI history endpoint HTTP 200",
            api(
                "GET",
                f"/api/v1/occupations/{occupation_id}/lmi-history"
            ),
            200
        )

        if isinstance(response, list) and response:
            chosen_id = occupation_id
            history = response
            break

    check(
        "LMI history contains real data",
        chosen_id is not None and bool(history)
    )

    check(
        "LMI history fields are valid",
        all(
            isinstance(point, dict)
            and bool(point.get("snapshotDate"))
            and bool(point.get("region"))
            and isinstance(point.get("demandScore"), (int, float))
            and isinstance(point.get("openJobPostingsCount"), int)
            for point in history
        )
    )

    dates = [point["snapshotDate"] for point in history]

    check(
        "LMI snapshot dates sorted ascending",
        dates == sorted(dates)
    )

    region = history[0]["region"]

    filtered = expect(
        "LMI history filter by region",
        api(
            "GET",
            f"/api/v1/occupations/{chosen_id}/lmi-history"
            + "?region=" + quote(region, safe="")
        ),
        200
    )

    check(
        "LMI region filter returns correct data",
        isinstance(filtered, list)
        and bool(filtered)
        and all(point["region"] == region for point in filtered)
    )

    detail = expect(
        "Occupation detail HTTP 200",
        api("GET", f"/api/v1/occupations/{chosen_id}"),
        200
    )

    check(
        "Occupation detail has correct ID",
        isinstance(detail, dict)
        and detail.get("id") == chosen_id
    )

    expect(
        "Unknown occupation LMI returns 404",
        api(
            "GET",
            "/api/v1/occupations/9223372036854775807/lmi-history"
        ),
        404
    )

    expect(
        "Invalid occupation ID returns 400",
        api("GET", "/api/v1/occupations/abc/lmi-history"),
        400
    )

    expect(
        "Invalid LMI region returns 400",
        api(
            "GET",
            f"/api/v1/occupations/{chosen_id}/lmi-history"
            + "?region=" + "X" * 51
        ),
        400
    )

    return chosen_id


def register_candidate(email, password):
    data = expect(
        "Register temporary W5 candidate",
        api(
            "POST",
            "/api/v1/auth/register",
            payload={
                "email": email,
                "password": password,
                "fullName": "W5 T6 E2E Test"
            }
        ),
        201
    )

    check(
        "Temporary candidate ID valid",
        isinstance(data, dict)
        and isinstance(data.get("id"), int)
        and data["id"] > 0
    )

    w4.verify_test_email(email)
    login = expect(
        "Login temporary W5 candidate",
        api(
            "POST",
            "/api/v1/auth/login",
            payload={"email": email, "password": password}
        ),
        200
    )

    check(
        "Temporary candidate JWT valid",
        isinstance(login, dict)
        and bool(login.get("accessToken"))
    )

    return data["id"], login["accessToken"]


def test_saved_occupations(a, b, occupation_id):
    print("===== W5 STAGE 2: SAVED OCCUPATIONS AND IDOR =====")

    path = "/api/v1/profile/saved-occupations"
    target = f"{path}/{occupation_id}"

    empty_a = expect(
        "Candidate A bookmarks initially empty",
        api("GET", path, a),
        200
    )

    empty_b = expect(
        "Candidate B bookmarks initially empty",
        api("GET", path, b),
        200
    )

    check(
        "Both bookmark lists are independent",
        empty_a == [] and empty_b == []
    )

    expect(
        "Anonymous bookmarks denied",
        api("GET", path),
        401
    )

    saved = expect(
        "Candidate A saves occupation",
        api("POST", target, a),
        200
    )

    check(
        "Saved occupation matches ID",
        saved.get("occupationId") == occupation_id
        and bool(saved.get("savedAt"))
    )

    repeated = expect(
        "Repeated save is idempotent",
        api("POST", target, a),
        200
    )

    check(
        "Repeated save preserves timestamp",
        repeated == saved
    )

    owned = expect(
        "Candidate A reads saved occupation",
        api("GET", path, a),
        200
    )

    check(
        "Candidate A owns saved record",
        owned == [saved]
    )

    other = expect(
        "Candidate B reads own empty bookmarks",
        api("GET", path, b),
        200
    )

    check(
        "Candidate B cannot read A bookmarks",
        other == []
    )

    error = expect(
        "Candidate B cannot delete A bookmark",
        api("DELETE", target, b),
        404
    )

    check(
        "IDOR error code is correct",
        isinstance(error, dict)
        and error.get("error") == "SAVED_OCCUPATION_NOT_FOUND"
    )

    owned = expect(
        "Candidate A bookmark still exists",
        api("GET", path, a),
        200
    )

    check(
        "IDOR did not change owner data",
        owned == [saved]
    )

    saved_b = expect(
        "Candidate B independently saves same occupation",
        api("POST", target, b),
        200
    )

    check(
        "Candidate B save has correct ID",
        saved_b.get("occupationId") == occupation_id
    )

    expect(
        "Candidate A removes own bookmark",
        api("DELETE", target, a),
        204
    )

    remaining_b = expect(
        "Candidate B bookmark remains",
        api("GET", path, b),
        200
    )

    check(
        "A deletion does not affect B",
        remaining_b == [saved_b]
    )

    expect(
        "Candidate B removes own bookmark",
        api("DELETE", target, b),
        204
    )

    expect(
        "Repeated deletion returns 404",
        api("DELETE", target, b),
        404
    )

    expect(
        "Invalid bookmark ID returns 400",
        api("POST", path + "/abc", a),
        400
    )

    expect(
        "Missing occupation returns 404",
        api("POST", path + "/9223372036854775807", a),
        404
    )


def test_recommendation_history(a_id, a, b):
    print("===== W5 STAGE 3: RECOMMENDATION HISTORY =====")

    history_path = "/api/v1/recommendations/history"

    no_history = expect(
        "Candidate B reads own recommendation history",
        api("GET", history_path, b),
        200
    )

    check(
        "Candidate B history initially empty",
        isinstance(no_history, dict)
        and no_history.get("content") == []
    )

    skill_catalog = expect(
        "Search skills for test candidate",
        api("GET", "/api/v1/skills?query=Java"),
        200
    )

    java_skill = next(
        (
            item for item in skill_catalog
            if item.get("code") == "SK-JAVA"
        ),
        None
    )

    check(
        "Seeded Java skill exists",
        isinstance(java_skill, dict)
        and isinstance(java_skill.get("id"), int)
    )

    created = expect(
        "Candidate A adds real skill",
        api(
            "POST",
            "/api/v1/profile/skills",
            a,
            {
                "skillId": java_skill["id"],
                "proficiencyLevel": "INTERMEDIATE",
                "yearsExperience": 1
            }
        ),
        201
    )

    check(
        "Skill was assigned to A",
        created.get("skillId") == java_skill["id"]
    )

    expect(
        "Candidate B cannot delete A skill",
        api(
            "DELETE",
            f"/api/v1/profile/skills/{java_skill['id']}",
            b
        ),
        404
    )

    recommendations = expect(
        "Candidate A gets recommendations",
        api("GET", "/api/v1/recommendations?limit=10", a),
        200
    )

    check(
        "Recommendations contain real occupations",
        isinstance(recommendations, list)
        and bool(recommendations)
        and isinstance(recommendations[0].get("occupationId"), int)
    )

    top_id = recommendations[0]["occupationId"]

    gap = expect(
        "Candidate A requests skill gap",
        api(
            "GET",
            f"/api/v1/recommendations/{top_id}/skill-gap",
            a
        ),
        200
    )

    check(
        "Skill gap matches recommended occupation",
        gap.get("occupationId") == top_id
    )

    history_a = expect(
        "Candidate A reads recommendation history",
        api("GET", history_path + "?page=0&size=10", a),
        200
    )

    records = history_a.get("content", [])

    check(
        "History contains a persisted recommendation",
        isinstance(records, list)
        and bool(records)
        and history_a.get("totalElements", 0) >= 1
    )

    check(
        "History response has correct fields",
        all(
            isinstance(item.get("id"), int)
            and isinstance(item.get("occupationId"), int)
            and isinstance(item.get("matchScore"), (int, float))
            and isinstance(item.get("skillGapCount"), int)
            and bool(item.get("recommendationDate"))
            for item in records
        )
    )

    other_history = expect(
        "Candidate B history remains private",
        api("GET", history_path, b),
        200
    )

    check(
        "Candidate B does not see A recommendations",
        other_history.get("content") == []
    )

    spoofed = expect(
        "Query userId cannot expose another history",
        api("GET", history_path + f"?userId={a_id}", b),
        200
    )

    check(
        "History is restricted to authenticated owner",
        spoofed.get("content") == []
    )

    expect(
        "Anonymous recommendation history denied",
        api("GET", history_path),
        401
    )

    expect(
        "Negative history page returns 400",
        api("GET", history_path + "?page=-1", a),
        400
    )

    expect(
        "Invalid history size returns 400",
        api("GET", history_path + "?size=101", a),
        400
    )

    expect(
        "Invalid recommendation limit returns 400",
        api("GET", "/api/v1/recommendations?limit=0", a),
        400
    )


def test_compare(a, b, a_id):
    print("===== W5 STAGE 4: RECOMMENDATION COMPARE =====")

    endpoint = "/api/v1/recommendations/compare"

    catalog = expect(
        "Compare occupation catalog HTTP 200",
        api("GET", "/api/v1/occupations?page=0&size=20"),
        200
    )

    ids = [
        item["id"]
        for item in catalog.get("content", [])[:4]
    ]

    check(
        "Four unique occupations available",
        len(ids) == 4 and len(set(ids)) == 4
    )

    before = expect(
        "Compare history before HTTP 200",
        api("GET", "/api/v1/recommendations/history?page=0&size=1", a),
        200
    )
    check(
        "Compare baseline recommendation history is valid",
        isinstance(before, dict)
        and isinstance(before.get("totalElements"), int)
    )
    before_count = before["totalElements"]

    for count in (2, 3, 4):
        requested = sorted(ids[:count], reverse=True)
        query = ",".join(map(str, requested))

        result = expect(
            f"Compare {count} occupations HTTP 200",
            api("GET", endpoint + "?occupationIds=" + query, a),
            200
        )

        check(
            f"Compare {count} preserves requested order",
            isinstance(result, list)
            and [item["occupationId"] for item in result] == requested
        )

        check(
            f"Compare {count} returns complete data",
            all(
                isinstance(item.get("occupationTitle"), str)
                and isinstance(item.get("finalScore"), (int, float))
                and 0 <= item["finalScore"] <= 100
                and isinstance(item.get("matchPercentage"), (int, float))
                and isinstance(item.get("scoreBreakdown"), dict)
                and isinstance(item.get("matchedSkills"), list)
                and isinstance(item.get("missingEssentialSkills"), list)
                and isinstance(item.get("missingOptionalSkills"), list)
                and isinstance(item.get("salary"), dict)
                and item["salary"].get("currency") == "VND"
                and "lmi" in item
                for item in result
            )
        )

        check(
            f"Compare {count} skill-match score consistent",
            all(
                abs(
                    item["matchPercentage"]
                    - item["scoreBreakdown"]["skillMatchPct"]
                ) < 0.11
                for item in result
            )
        )

    invalid_queries = [
        ("missing parameter", ""),
        ("blank parameter", "?occupationIds="),
        ("one occupation", f"?occupationIds={ids[0]}"),
        (
            "five occupations",
            "?occupationIds="
            + ",".join(map(str, ids + [9223372036854775807]))
        ),
        ("duplicate IDs", f"?occupationIds={ids[0]},{ids[0]}"),
        ("non-numeric ID", f"?occupationIds=abc,{ids[1]}"),
        ("zero ID", f"?occupationIds=0,{ids[1]}"),
        (
            "overflow ID",
            f"?occupationIds=9223372036854775808,{ids[1]}"
        )
    ]

    for name, query in invalid_queries:
        error = expect(
            f"Compare {name} HTTP 400",
            api("GET", endpoint + query, a),
            400
        )

        check(
            f"Compare {name} error code",
            isinstance(error, dict)
            and error.get("error") == "INVALID_PARAMETER"
        )

    valid_query = f"?occupationIds={ids[0]},{ids[1]}"

    unknown_query = f"?occupationIds={ids[0]},9223372036854775807"
    for label, token in (
        ("candidate with skills", a),
        ("candidate without skills", b)
    ):
        error = expect(
            f"Compare unknown occupation HTTP 404 - {label}",
            api("GET", endpoint + unknown_query, token),
            404
        )
        check(
            f"Compare missing occupation code - {label}",
            isinstance(error, dict)
            and error.get("error") == "RESOURCE_NOT_FOUND"
        )

    error = expect(
        "Compare candidate without skills HTTP 400",
        api("GET", endpoint + valid_query, b),
        400
    )

    check(
        "Compare requires candidate skills",
        isinstance(error, dict)
        and error.get("error") == "NO_SKILLS_DECLARED"
    )

    spoofed = expect(
        "Compare ignores spoofed userId HTTP 400",
        api("GET", endpoint + valid_query + f"&userId={a_id}", b),
        400
    )
    check(
        "Compare candidate identity comes from JWT",
        isinstance(spoofed, dict)
        and spoofed.get("error") == "NO_SKILLS_DECLARED"
    )

    expect(
        "Compare anonymous request HTTP 401",
        api("GET", endpoint + valid_query),
        401
    )

    admin_login = expect(
        "Compare security admin login",
        api(
            "POST",
            "/api/v1/auth/login",
            payload={
                "email": "w4-demo-admin@demo.invalid",
                "password": os.environ["W4_DEMO_ADMIN_PASSWORD"]
            }
        ),
        200
    )

    expect(
        "Compare admin forbidden HTTP 403",
        api(
            "GET",
            endpoint + valid_query,
            admin_login["accessToken"]
        ),
        403
    )

    after = expect(
        "Compare history after HTTP 200",
        api("GET", "/api/v1/recommendations/history?page=0&size=1", a),
        200
    )
    check(
        "Compare never writes recommendation_logs",
        isinstance(after, dict)
        and after.get("totalElements") == before_count
    )

def configure_isolated():
    def isolated_docker(*args):
        command = [
            "docker", "compose",
            "--project-name", "career-w5t6-cleanverify",
            "--env-file", ".env",
            "-f", "scripts/docker-compose.clean-verify.yml",
            *args
        ]
        result = subprocess.run(
            command,
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace"
        )
        if result.returncode:
            raise RuntimeError(
                "Isolated Docker failed: "
                + (result.stderr or result.stdout)[:450]
            )
        return result.stdout.strip()

    w4.BASE_URL = "http://127.0.0.1:18080"
    w4.docker = isolated_docker


def parse_args():
    parser = argparse.ArgumentParser(
        description="W5 E2E with optional isolated Docker environment"
    )
    parser.add_argument(
        "--skip-week4", action="store_true",
        help="Skip W4 baseline if it was executed separately"
    )
    parser.add_argument(
        "--isolated", action="store_true",
        help="Use isolated Docker project and backend port 18080"
    )
    return parser.parse_args()


def main():
    args = parse_args()
    if args.isolated:
        configure_isolated()

    if not os.getenv("W4_DEMO_ADMIN_PASSWORD"):
        raise RuntimeError("Set W4_DEMO_ADMIN_PASSWORD before W5 E2E")

    # Preserve all 89 Week 4 integration assertions when not skipped.
    print("===== W5-T6: FULL SYSTEM E2E =====")
    if not args.skip_week4:
        w4.main()
    else:
        print("W4 baseline was skipped (already run independently).")

    migration = database_sql(
        "SELECT COUNT(*) FROM flyway_schema_history "
        "WHERE version = '6' AND success = true;"
    )

    check(
        "Flyway V6 successfully applied",
        migration.strip() == "1"
    )

    occupation_id = test_lmi_history()

    marker = uuid.uuid4().hex[:12]
    password = "W5Temp!" + uuid.uuid4().hex[:12]

    email_a = f"w5-t6-{marker}-a@test.invalid"
    email_b = f"w5-t6-{marker}-b@test.invalid"

    try:
        a_id, token_a = register_candidate(email_a, password)
        _, token_b = register_candidate(email_b, password)

        test_saved_occupations(token_a, token_b, occupation_id)
        test_recommendation_history(a_id, token_a, token_b)
        test_compare(token_a, token_b, a_id)

    finally:
        # Only delete uniquely named, temporary E2E accounts.
        # Dependent rows cascade through database foreign keys.
        database_sql(
            "DELETE FROM users WHERE email IN "
            f"('{email_a}', '{email_b}');"
        )

        print("Temporary W5 test accounts cleaned.")

    print(f"===== W5 FULL E2E PASSED: {w4.CHECKS} CHECKS =====")


if __name__ == "__main__":
    try:
        main()
    except (
        AssertionError,
        RuntimeError,
        ValueError,
        OSError,
        TypeError,
        KeyError,
        AttributeError,
        StopIteration
    ) as error:
        print("ERROR: " + str(error), file=sys.stderr)
        sys.exit(1)
