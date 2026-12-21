import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch


SCRIPT = Path(__file__).with_name("publish-demo-onet.py")
SPEC = importlib.util.spec_from_file_location("publish_demo_onet", SCRIPT)
PUBLISHER = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(PUBLISHER)


class PublicationEvidenceTests(unittest.TestCase):
    def publication_requests(self, evidence_expected, expected_ids):
        calls = []

        def fake_request(path, token=None, payload=None):
            calls.append((path, token, payload))
            if path.endswith("/preview"):
                return {"enabled": True, "token": "preview-token", "inserted": 1,
                        "updated": 0, "unchanged": 0, "conflicting": 0, "rejected": 0, "items": []}
            return {"id": 81}

        with patch.object(PUBLISHER, "request", side_effect=fake_request):
            if evidence_expected.startswith("O*NET"):
                evidence = f"O*NET 30.3; SHA-256 {PUBLISHER.ARCHIVE_HASH}; bản demo cô lập."
                PUBLISHER.publish(expected_ids, "fixture-token", evidence)
            else:
                sample = {
                    "id": 91, "status": "APPROVED", "count": 6, "total": 7, "score": 35,
                    "published": False, "provider": "TECHJOBS", "region": "HCMC",
                    "sourceUrl": "https://techjobs.vn/api/v1/jobs?q=private-filter&city=HCMC&page=1",
                    "sourceVersion": "2026-12-20", "observedOn": "2026-12-20",
                    "collectedAt": "2026-12-20T09:00:00Z",
                }
                with patch.object(PUBLISHER, "existing", return_value=6), \
                        patch.object(PUBLISHER, "sql", return_value=json.dumps(sample)):
                    PUBLISHER.publish_techjobs("fixture-token")

        self.assertEqual([call[0] for call in calls], [
            PUBLISHER.SCOPE + "/publications/preview", PUBLISHER.SCOPE + "/publications",
        ])
        preview_payload = calls[0][2]
        publication_payload = calls[1][2]
        self.assertEqual(preview_payload["ids"], expected_ids)
        self.assertEqual(publication_payload["ids"], expected_ids)
        self.assertEqual(publication_payload["evidence"], evidence_expected)
        return publication_payload["evidence"]

    def test_onet_publication_keeps_verified_version_and_archive_checksum(self):
        evidence = self.publication_requests(
            f"O*NET 30.3; SHA-256 {PUBLISHER.ARCHIVE_HASH}; bản demo cô lập.", [11, 12],
        )
        self.assertIn(PUBLISHER.ARCHIVE_HASH, evidence)
        self.assertIn("O*NET 30.3", evidence)

    def test_techjobs_publication_uses_only_techjobs_hcmc_observation_evidence(self):
        evidence = self.publication_requests(
            "TechJobs.vn; mẫu tuyển dụng HCMC; quan sát 2026-12-20; "
            "6/7 tin khớp; nguồn https://techjobs.vn/api/v1/jobs.", [91],
        )
        self.assertNotIn(PUBLISHER.ARCHIVE_HASH, evidence)
        self.assertNotIn("O*NET", evidence)
        self.assertNotIn("private-filter", evidence)

    def test_techjobs_rejects_unrelated_sources_before_publication(self):
        for url in (
            "https://techjobs.vn.example.test/api/v1/jobs",
            "https://techjobs.vn/api/v1/jobs/123",
            "https://techjobs.vn/developers",
            "http://techjobs.vn/api/v1/jobs",
        ):
            with self.subTest(url=url):
                sample = {
                    "id": 91, "status": "APPROVED", "published": False,
                    "provider": "TECHJOBS", "region": "HCMC", "count": 6, "total": 7,
                    "sourceUrl": url, "observedOn": "2026-12-20",
                }
                with patch.object(PUBLISHER, "existing", return_value=6), \
                        patch.object(PUBLISHER, "sql", return_value=json.dumps(sample)), \
                        patch.object(PUBLISHER, "request") as request:
                    with self.assertRaisesRegex(RuntimeError, "TechJobs HCMC"):
                        PUBLISHER.publish_techjobs("fixture-token")
                request.assert_not_called()

    def test_preview_noop_does_not_send_publication_request(self):
        calls = []

        def fake_request(path, token=None, payload=None):
            calls.append(path)
            return {"enabled": True, "token": "fixture", "inserted": 0, "updated": 0,
                    "unchanged": 1, "conflicting": 0, "rejected": 0, "items": []}

        with patch.object(PUBLISHER, "request", side_effect=fake_request):
            PUBLISHER.publish([7], "fixture-token", "O*NET fixture")
        self.assertEqual(calls, [PUBLISHER.SCOPE + "/publications/preview"])


if __name__ == "__main__":
    unittest.main()
