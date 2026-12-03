
#!/usr/bin/env python3
"""W5-T6 - E2E tests for Week 1 through Week 5.

Reuses all W4 checks, then tests W5 saved occupations,
LMI history, recommendation history, and IDOR protection.

W5-T1 compare tests remain pending until that API is merged.
Requires local development Docker Compose and Python 3.12+.
"""

import importlib.util
import os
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


def main():
    # Preserve all 89 Week 4 integration assertions.
    print("===== W5-T6: FULL SYSTEM E2E =====")
    w4.main()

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

    finally:
        # Only delete uniquely named, temporary E2E accounts.
        # Dependent rows cascade through database foreign keys.
        database_sql(
            "DELETE FROM users WHERE email IN "
            f"('{email_a}', '{email_b}');"
        )

        print("Temporary W5 test accounts cleaned.")

    print("PENDING - W5-T1 Recommendation Compare API")
    print(
        "Compare tests will become mandatory "
        "after the API contract is merged."
    )

    print(
        f"===== W5 AVAILABLE E2E PASSED: "
        f"{w4.CHECKS} CHECKS; COMPARE PENDING ====="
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
        KeyError,
        AttributeError,
        StopIteration
    ) as error:
        print("ERROR: " + str(error), file=sys.stderr)
        sys.exit(1)
