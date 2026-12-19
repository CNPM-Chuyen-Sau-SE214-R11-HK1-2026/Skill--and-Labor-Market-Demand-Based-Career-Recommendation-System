import sys
import json
import csv
import math
import importlib.util
import platform
from pathlib import Path
from datetime import datetime, timezone

sys.dont_write_bytecode = True

root = Path(sys.argv[1])
output = Path(sys.argv[2])
commit = sys.argv[3]

source = root / "scripts" / "benchmark-week5.py"

spec = importlib.util.spec_from_file_location("benchmark", source)
benchmark = importlib.util.module_from_spec(spec)
spec.loader.exec_module(benchmark)

def write_report():
    rows = []

    for result in benchmark.RESULTS:
        row = dict(result)

        success = row["success"]
        requests = row["requests"]

        if success > 50:
            raise RuntimeError("Unexpected sample size")

        row["p99_ms"] = row["max_ms"] if success else None
        row["error_rate_pct"] = row["failures"] * 100 / requests

        rows.append(row)

    passed = len(rows) == 7 and all(
        r["passed"] and r["requests"] == 50
        and r["error_rate_pct"] == 0
        for r in rows
    )

    report = {
        "commit": commit,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "environment": platform.platform(),
        "concurrency": 50,
        "warmup_requests": 3,
        "percentile_method": "nearest-rank",
        "all_passed": passed,
        "results": rows
    }

    (output / "benchmark-results.json").write_text(
        json.dumps(report, indent=2),
        encoding="utf-8"
    )

    fields = [
        "name", "requests", "success", "failures",
        "p50_ms", "p95_ms", "p99_ms",
        "max_ms", "error_rate_pct", "limit_ms", "passed"
    ]

    with (output / "benchmark-results.csv").open(
        "w", encoding="utf-8", newline=""
    ) as file:
        writer = csv.DictWriter(
            file, fieldnames=fields, extrasaction="ignore"
        )
        writer.writeheader()
        writer.writerows(rows)

    print("\n===== MP-76 BENCHMARK SUMMARY =====")

    for row in rows:
        print(row)

    print("OVERALL:", "PASS" if passed else "FAIL")

    return passed

benchmark.write_report = write_report

sys.argv = [str(source), "--isolated"]

try:
    benchmark.main()

except Exception as error:
    if not (output / "benchmark-results.json").exists():
        write_report()

    print("ERROR:", error)
    sys.exit(1)
