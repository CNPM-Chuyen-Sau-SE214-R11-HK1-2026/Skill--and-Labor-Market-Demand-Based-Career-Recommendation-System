#!/usr/bin/env python3
"""W5-T6 performance benchmark - Python standard library only.

Run against local Docker development services.
50 concurrent requests per endpoint, after warm-up.
Uses a temporary candidate and cleans it up afterward.
"""

import importlib.util
import math
import subprocess
import platform
import statistics
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from threading import Barrier

ROOT = Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location(
    "week4", ROOT / "scripts" / "test-week4-e2e.py"
)
w4 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w4)

CONCURRENCY = 50
RESULTS = []


def require_api(method, path, token=None, payload=None, expected=200):
    status, body = w4.api(method, path, token, payload)
    if status != expected:
        raise RuntimeError(
            f"{method} {path}: expected {expected}, got {status}; "
            f"response={str(body)[:180]}"
        )
    return body


def percentile(values, p):
    ordered = sorted(values)
    index = max(0, math.ceil(len(ordered) * p) - 1)
    return ordered[index]


def benchmark(name, path, token, limit_ms):
    print(f"\n===== {name} =====", flush=True)

    # Warm up JVM, connection pool and database.
    for _ in range(3):
        require_api("GET", path, token)

    barrier = Barrier(CONCURRENCY)

    def worker(index):
        try:
            barrier.wait(timeout=30)
            start = time.perf_counter()
            status, _ = w4.api("GET", path, token)
            elapsed = (time.perf_counter() - start) * 1000
            return index, status, elapsed, None
        except Exception as error:
            return index, None, None, str(error)

    with ThreadPoolExecutor(max_workers=CONCURRENCY) as pool:
        futures = [
            pool.submit(worker, index)
            for index in range(CONCURRENCY)
        ]
        samples = [future.result() for future in as_completed(futures)]

    successful = [
        elapsed
        for _, status, elapsed, error in samples
        if status == 200 and error is None
    ]
    failures = [
        (index, status, error)
        for index, status, _, error in samples
        if status != 200 or error is not None
    ]

    result = {
        "name": name,
        "requests": CONCURRENCY,
        "success": len(successful),
        "failures": len(failures),
        "limit_ms": limit_ms,
        "avg_ms": statistics.mean(successful) if successful else None,
        "p50_ms": percentile(successful, 0.50) if successful else None,
        "p95_ms": percentile(successful, 0.95) if successful else None,
        "max_ms": max(successful) if successful else None
    }

    result["passed"] = (
        not failures
        and result["p95_ms"] is not None
        and result["p95_ms"] < limit_ms
    )

    RESULTS.append(result)

    print(
        f"HTTP 200: {len(successful)}/{CONCURRENCY} | "
        f"Errors: {len(failures)}"
    )

    if successful:
        print(
            f"Average: {result['avg_ms']:.1f} ms | "
            f"P50: {result['p50_ms']:.1f} ms | "
            f"P95: {result['p95_ms']:.1f} ms | "
            f"Max: {result['max_ms']:.1f} ms"
        )

    print(
        f"Target: P95 < {limit_ms} ms | "
        f"{'PASS' if result['passed'] else 'FAIL'}"
    )

    for index, status, error in failures[:5]:
        print(f"  Failed request {index}: HTTP {status}, {error}")

    return result


def format_ms(value):
    return f"{value:.1f}" if value is not None else "N/A"


def write_report():
    report = ROOT / "docs" / "audit" / "week5-performance-report.md"
    report.parent.mkdir(parents=True, exist_ok=True)

    lines = [
        "# Báo cáo kiểm thử hiệu năng W5-T6",
        "",
        "## 1. Môi trường và phương pháp",
        "",
        f"- Thời điểm (UTC): {datetime.now(timezone.utc).isoformat()}",
        f"- Hệ điều hành máy chạy: {platform.platform()}",
        f"- Môi trường đích: {w4.BASE_URL} (Backend + PostgreSQL Docker local)",
        f"- Số request đồng thời cho mỗi API: **{CONCURRENCY}**",
        "- Warm-up: 3 request trước mỗi lượt đo",
        "- Công cụ: Python standard library, ThreadPoolExecutor",
        "- Thời gian đo: Từ lúc gửi HTTP đến khi nhận và đọc phản hồi",
        "- Phép đo bao gồm chi phí mạng localhost và HTTP client",
        "- Tiêu chí đánh giá: 100% HTTP 200 và P95 dưới ngưỡng",
        "",
        "## 2. Kết quả benchmark",
        "",
        "| API | HTTP 200 | Avg (ms) | P50 (ms) | P95 (ms) | Max (ms) | Ngưỡng P95 | Kết quả |",
        "|---|---:|---:|---:|---:|---:|---:|---|"
    ]

    for item in RESULTS:
        lines.append(
            f"| {item['name']} "
            f"| {item['success']}/{item['requests']} "
            f"| {format_ms(item['avg_ms'])} "
            f"| {format_ms(item['p50_ms'])} "
            f"| {format_ms(item['p95_ms'])} "
            f"| {format_ms(item['max_ms'])} "
            f"| < {item['limit_ms']} ms "
            f"| {'PASS' if item['passed'] else 'FAIL'} |"
        )

    all_passed = bool(RESULTS) and all(
        item["passed"] for item in RESULTS
    )

    lines.extend([
        "",
        "## 3. Kết luận",
        "",
        (
            "**PASS:** Tất cả API đạt ngưỡng P95 đã chọn."
            if all_passed
            else "**CHƯA ĐẠT:** Có API vượt ngưỡng P95 hoặc có lỗi HTTP."
        ),
        "",
        "Đây là kết quả một lượt benchmark trên Docker local. "
        "Cần chạy lặp lại và kiểm tra số lượng SQL query "
        "để kết luận riêng về N+1 query.",
        "",
        "Báo cáo không chứa mật khẩu hoặc JWT.",
        ""
    ])

    preserved = ""
    if report.exists():
        existing = report.read_text(encoding="utf-8")
        marker = "\n## 4."
        if existing.startswith("## 4."):
            preserved = existing
        elif marker in existing:
            preserved = existing[existing.index(marker) + 1:]

    content = "\n".join(lines).rstrip() + "\n"
    if preserved:
        content += "\n---\n\n" + preserved

    report.write_text(content, encoding="utf-8")
    print(f"\nReport: {report.relative_to(ROOT)}")
    return all_passed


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


def main():
    if sys.argv[1:] == ["--isolated"]:
        configure_isolated()
    elif sys.argv[1:]:
        raise RuntimeError("Usage: benchmark-week5.py [--isolated]")
    print("===== W5-T6 PERFORMANCE BENCHMARK =====")
    print(f"Concurrent requests: {CONCURRENCY}")

    # Prevent accidentally using a remote deployment.
    if w4.BASE_URL not in (
        "http://127.0.0.1:8080",
        "http://127.0.0.1:18080"
    ):
        raise RuntimeError("Benchmark only supports local Docker")

    require_api("GET", "/api/health")

    catalog = require_api(
        "GET",
        "/api/v1/occupations?page=0&size=20"
    )

    occupations = catalog.get("content", [])

    occupation_ids = list(dict.fromkeys(
        item["id"] for item in occupations
    ))

    if len(occupation_ids) < 4:
        raise RuntimeError("Benchmark requires four occupations")

    occupation_id = occupation_ids[0]

    marker = uuid.uuid4().hex[:16]
    email = f"w5-benchmark-{marker}@test.invalid"
    password = "W5Benchmark!" + uuid.uuid4().hex[:16]

    user_created = False

    try:
        require_api(
            "POST",
            "/api/v1/auth/register",
            payload={
                "email": email,
                "password": password,
                "fullName": "W5 Performance Test"
            },
            expected=201
        )
        user_created = True

        auth = require_api(
            "POST",
            "/api/v1/auth/login",
            payload={"email": email, "password": password}
        )

        token = auth["accessToken"]

        skills = require_api(
            "GET",
            "/api/v1/skills?query=Java"
        )

        java_skill = next(
            (
                skill for skill in skills
                if skill.get("code") == "SK-JAVA"
            ),
            None
        )

        if java_skill is None:
            raise RuntimeError("Seeded Java skill not found")

        require_api(
            "POST",
            "/api/v1/profile/skills",
            token,
            {
                "skillId": java_skill["id"],
                "proficiencyLevel": "INTERMEDIATE",
                "yearsExperience": 1
            },
            expected=201
        )

        require_api(
            "POST",
            f"/api/v1/profile/saved-occupations/{occupation_id}",
            token,
            expected=200
        )

        owned = require_api(
            "GET",
            "/api/v1/profile/saved-occupations",
            token
        )

        if (
            not isinstance(owned, list)
            or not any(
                item.get("occupationId") == occupation_id
                for item in owned
            )
        ):
            raise RuntimeError("Saved occupation seed failed")

        print("Saved occupation seed verified: non-empty list")

        compare_paths = []

        for count in (2, 3, 4):
            selected = occupation_ids[:count]
            ids = ",".join(map(str, selected))
            compare_path = (
                "/api/v1/recommendations/compare?occupationIds=" + ids
            )
            response = require_api("GET", compare_path, token)

            if (
                not isinstance(response, list)
                or [item.get("occupationId") for item in response]
                != selected
            ):
                raise RuntimeError(
                    f"Compare {count} occupation seed failed"
                )

            compare_paths.append((count, compare_path))

        benchmark(
            "Occupation catalog",
            "/api/v1/occupations?page=0&size=10",
            None,
            300
        )

        benchmark(
            "LMI history",
            f"/api/v1/occupations/{occupation_id}/lmi-history",
            None,
            300
        )

        benchmark(
            "Saved occupations",
            "/api/v1/profile/saved-occupations",
            token,
            300
        )

        benchmark(
            "Recommendation Top 10",
            "/api/v1/recommendations?limit=10",
            token,
            500
        )

        for count, compare_path in compare_paths:
            benchmark(
                f"Recommendation Compare {count}",
                compare_path,
                token,
                500
            )

    finally:
        if user_created:
            w4.database_sql(
                f"DELETE FROM users WHERE email = '{email}';"
            )
            print("\nTemporary benchmark account cleaned.")

    if not write_report():
        raise RuntimeError(
            "Benchmark targets not met. Review the generated report."
        )

    print("\n===== ALL PERFORMANCE TARGETS PASSED =====")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("ERROR: " + str(error), file=sys.stderr)
        sys.exit(1)
