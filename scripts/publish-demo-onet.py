"""Nạp lô O*NET đã đối chiếu vào đúng Compose demo và xuất bản qua API Admin."""

import argparse
import csv
import getpass
import hashlib
import io
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path
from urllib.parse import urlsplit


ARCHIVE_HASH = "7758ec966fd91895b3d290b83c9f1f1d46730d37fdda4faac67104d1c0d2a780"
ARCHIVE_URL = "https://www.onetcenter.org/dl_files/database/db_30_3_text.zip"
API = "http://127.0.0.1:18077/api/v1"
SCOPE = "/admin/data-sync"
COMPOSE = "careerrec-local-demo"
SKILL = "ONET-2.A.1.A"


def docker(*args, data=None):
    return subprocess.run(["docker", *args], input=data, check=True, stdout=subprocess.PIPE).stdout


def sql(query):
    return docker("exec", "-i", COMPOSE + "-postgres-1", "psql", "-X", "-Atq",
                  "-v", "ON_ERROR_STOP=1", "-U", "careerrec_demo", "-d", "careerrec_local_demo",
                  data=query.encode("utf-8")).decode("utf-8").strip()


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def request(path, token=None, payload=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        with urllib.request.urlopen(urllib.request.Request(
            API + path, data=None if payload is None else json.dumps(payload).encode(),
            headers=headers,
        ), timeout=20) as response:
            content = response.read()
            return json.loads(content) if content else None
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"API {path}: HTTP {error.code}") from error


def verified_records(archive_path):
    with archive_path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != ARCHIVE_HASH:
            raise RuntimeError("SHA-256 gói O*NET không khớp bản 30.3 đã đối chiếu.")
    with zipfile.ZipFile(archive_path) as archive:
        def read(name):
            with archive.open(f"db_30_3_text/{name}") as stream:
                return list(csv.reader(io.TextIOWrapper(stream, encoding="utf-8"), delimiter="\t"))[1:]

        occupations = {record[0]: record for record in read("Occupation Data.txt")}
        result = []
        for source, internal, name in (
            ("15-1252.00", "SOC-15-1252", "Software Developers"),
            ("15-1253.00", "SOC-15-1251", "Software Quality Assurance Analysts and Testers"),
            ("15-2051.00", "SOC-15-2051", "Data Scientists"),
        ):
            record = occupations[source]
            if record[1] != name:
                raise RuntimeError(f"Tên nghề nguồn {source} không khớp.")
            result.append(("OCCUPATION", source, {"title": name, "description": record[2]}, internal))
        result.append(("SKILL", "2.A.1.a", {"name": "Reading Comprehension"}, SKILL))
        skills = read("Essential Skills.txt")
        for source, internal, importance in (("15-1252.00", "SOC-15-1252", "3.50"),
                                              ("15-1253.00", "SOC-15-1251", "4.00")):
            row = next(record for record in skills
                       if record[:2] == [source, "2.A.1.a"] and record[3] == "IM")
            if row[2] != "Reading Comprehension" or row[4] != importance or row[9] != "N":
                raise RuntimeError("Quan hệ kỹ năng nguồn không khớp phiên bản đã đối chiếu.")
            result.append(("OCCUPATION_SKILL", row[0] + ":" + row[1], {
                "occupationCode": row[0], "skillCode": row[1], "importance": float(importance), "period": row[11],
            }, internal))
        return result


def verify_demo():
    containers = json.loads(docker("inspect", COMPOSE + "-backend-1", COMPOSE + "-postgres-1"))
    for item in containers:
        labels = item["Config"]["Labels"]
        if labels.get("com.docker.compose.project") != COMPOSE or not item["State"]["Running"]:
            raise RuntimeError("Chỉ được chạy với Compose careerrec-local-demo.")
    backend = containers[0]
    env = set(backend["Config"]["Env"])
    if not {"SPRING_PROFILES_ACTIVE=local-demo", "POSTGRES_HOST=postgres",
            "POSTGRES_DB=careerrec_local_demo", "CAREERREC_DATA_PUBLICATION_ENABLED=true"} <= env:
        raise RuntimeError("Khởi động Compose demo bằng tùy chọn -VerifiedData.")
    if any(value.startswith("SPRING_DATASOURCE_URL=") for value in env):
        raise RuntimeError("Backend demo đang ghi đè URL cơ sở dữ liệu.")
    if {"HostIp": "127.0.0.1", "HostPort": "18077"} not in backend["NetworkSettings"]["Ports"]["8080/tcp"]:
        raise RuntimeError("Cổng backend demo không trỏ đúng loopback.")
    if sql("select current_database();") != "careerrec_local_demo":
        raise RuntimeError("Cơ sở dữ liệu đích không phải DB demo.")


def stage(records):
    values = ",\n".join("(" + ",".join(map(literal, (kind, external, json.dumps(payload)))) + "::jsonb)"
                        for kind, external, payload, _ in records)
    return int(sql(f"""
        begin;
        select pg_advisory_xact_lock(26002730) \\g /dev/null
        with source(kind, external_id, payload) as (values {values}),
        missing as (
            select * from source s where not exists (
                select 1 from data_sync_observations o where o.provider='ONET'
                and o.kind=s.kind and o.external_id=s.external_id and o.source_version='30.3')
        ), run as (
            insert into data_sync_runs(provider,status,requested_by,finished_at,inserted_count)
            select 'ONET','SUCCESS','Admin demo · gói đối chiếu 30.3',current_timestamp,count(*) from missing
            having count(*) > 0 returning id
        ), inserted as (
            insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,payload)
            select run.id,'ONET',kind,{literal(ARCHIVE_URL)},external_id,'30.3',payload from missing cross join run
            returning id
        ) select count(*) from inserted;
        commit;
    """))


def existing(table, code):
    value = sql(f"select id from {table} where code={literal(code)};")
    return int(value) if value else None


def review(records, token):
    ids = []
    for kind, external, payload, internal in records:
        # Đối chiếu cả payload, từ chối tái sử dụng quan sát khác nội dung.
        record = json.loads(sql(f"""
            select json_build_object('id',id,'status',status,'occupation',occupation_id,'skill',skill_id,
                'matches',payload={literal(json.dumps(payload))}::jsonb) from data_sync_observations
            where provider='ONET' and kind={literal(kind)} and external_id={literal(external)} and source_version='30.3';
        """))
        if not record["matches"] or record["status"] == "REJECTED":
            raise RuntimeError(f"Quan sát {external} đã có quyết định hoặc nội dung khác.")
        refs = {
            "occupationId": existing("occupations", internal or "SOC-15-1252") if kind != "SKILL" else None,
            "skillId": existing("skills", SKILL) if kind != "OCCUPATION" else None,
        }
        if (kind != "SKILL" and refs["occupationId"] is None
                or kind != "OCCUPATION" and refs["skillId"] is None):
            raise RuntimeError(f"Thiếu danh mục nội bộ cho {external}.")
        if record["status"] == "PENDING":
            request(SCOPE + f"/observations/{record['id']}/review", token, {"approved": True, **refs})
        elif (record["occupation"], record["skill"]) != (refs["occupationId"], refs["skillId"]):
            raise RuntimeError(f"Ánh xạ đã duyệt của {external} không khớp.")
        ids.append(record["id"])
    return ids


def publish(ids, token, evidence):
    preview = request(SCOPE + "/publications/preview", token, {"ids": ids})
    if not preview["enabled"] or preview["conflicting"] or preview["rejected"]:
        raise RuntimeError(f"Dừng xuất bản vì preview chưa hợp lệ: {preview['items']}")
    if not (preview["inserted"] or preview["updated"]):
        return
    result = request(SCOPE + "/publications", token, {
        "ids": ids, "token": preview["token"], "evidence": evidence,
    })
    print(f"Đã xuất bản lượt {result['id']} ({preview['inserted']} thêm, {preview['updated']} cập nhật).")


def publish_techjobs(token):
    if existing("occupations", "SOC-15-1252") != 6:
        raise RuntimeError("ID nghề demo không khớp cấu hình TechJobs HCMC.")
    digest = hashlib.sha256(b"[full stack developer, software developer]").hexdigest()
    scope = literal(f"6:hcm:6:7:{digest}:Software Developer")
    today = "timezone('Asia/Ho_Chi_Minh', now())::date"
    query = f"""
        select json_build_object('id',o.id,'status',o.status,'count',o.payload->'openJobPostingsCount',
            'total',o.payload->'providerResultCount','score',o.payload->'demandScore','published',exists(
                select 1 from data_publication_items i join data_publications p on p.id=i.publication_id
                where i.observation_id=o.id and p.rolled_back_at is null),
            'provider',o.provider,'region',o.region,'sourceUrl',o.source_url,
            'sourceVersion',o.source_version,'observedOn',o.observed_on,'collectedAt',o.collected_at)
        from data_sync_observations o
        where o.provider='TECHJOBS' and o.kind='SAMPLED_LMI' and o.external_id={scope} and o.observed_on={today};
    """
    row = sql(query)
    if not row:
        latest = request(SCOPE, token)["runs"]
        previous_id = latest[0]["id"] if latest else 0
        request(SCOPE + "/runs", token, {"provider": "TECHJOBS"})
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            runs = request(SCOPE, token)["runs"]
            completed = next((run for run in runs if run["provider"] == "TECHJOBS"
                              and run["id"] > previous_id and run["status"] != "RUNNING"), None)
            if completed:
                if completed["status"] != "SUCCESS":
                    raise RuntimeError("TechJobs chưa cung cấp mẫu đầy đủ. Kiểm tra lịch sử đồng bộ trong Admin.")
                break
            time.sleep(2)
        row = sql(query)
    if not row:
        raise RuntimeError("Chưa có quan sát mẫu TechJobs hợp lệ cho ngày hiện tại.")
    sample = json.loads(row)
    if sample["status"] == "PENDING":
        request(SCOPE + f"/observations/{sample['id']}/review", token, {"approved": True, "occupationId": 6})
    elif sample["status"] != "APPROVED":
        raise RuntimeError("Mẫu TechJobs đã bị từ chối. Giữ nguyên quyết định.")
    if not sample["published"]:
        source = urlsplit(str(sample.get("sourceUrl") or ""))
        if (sample.get("provider") != "TECHJOBS" or sample.get("region") != "HCMC" or
                source.scheme != "https" or source.netloc.lower() != "techjobs.vn" or
                not source.path.startswith("/developers") or not sample.get("observedOn") or
                sample.get("count") is None or sample.get("total") is None):
            raise RuntimeError("Thiếu metadata TechJobs HCMC đã xác minh; không tạo bằng chứng xuất bản.")
        source_url = f"{source.scheme}://{source.netloc}{source.path}"
        evidence = (f"TechJobs.vn; mẫu tuyển dụng HCMC; quan sát {sample['observedOn']}; "
                    f"{sample['count']}/{sample['total']} tin khớp; nguồn {source_url}.")
        publish([sample["id"]], token, evidence)
    print(f"TechJobs HCMC · {sample['count']}/{sample['total']} tin khớp · điểm thí điểm {sample['score']}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Gói chính thức db_30_3_text.zip")
    parser.add_argument("--techjobs", action="store_true", help="Thu và giữ mẫu thật HCMC của ngày hiện tại")
    args = parser.parse_args()
    records = verified_records(args.archive)
    verify_demo()
    session = request("/auth/login", payload={
        "email": "admin.demo@example.com",
        "password": os.environ.get("CAREERREC_DEMO_PASSWORD") or getpass.getpass("Mật khẩu Admin demo: "),
    })
    token = session["accessToken"]
    if existing("skills", SKILL) is None:
        request("/admin/skills", token, {
            "code": SKILL, "name": "Đọc hiểu văn bản", "skillType": "SOFT",
            "description": "Reading Comprehension · O*NET 30.3 · 2.A.1.a",
        })
    added = stage(records)
    onet_evidence = f"O*NET 30.3; SHA-256 {ARCHIVE_HASH}; bản demo cô lập."
    publish(review([row for row in records if row[0] != "OCCUPATION_SKILL"], token), token, onet_evidence)
    publish(review([row for row in records if row[0] == "OCCUPATION_SKILL"], token), token, onet_evidence)
    print(f"Đã kiểm tra {len(records)} quan sát O*NET; mới đưa vào hàng chờ: {added}.")
    if args.techjobs:
        publish_techjobs(token)


if __name__ == "__main__":
    main()
