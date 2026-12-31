import json
import logging
import sys
import unittest
from unittest.mock import MagicMock, patch

# The Lambda runtime provides boto3; it is not a package dependency.
sys.modules.setdefault("boto3", MagicMock())

import app  # noqa: E402


class NullCoralogixLogger(logging.NullHandler):
    def __init__(self, *args):
        super().__init__()

    @staticmethod
    def flush_messages():
        pass


def response(body):
    mock = MagicMock()
    mock.read.return_value = body.encode("utf-8")
    return mock


def record(record_id, log_date):
    return {"Id": record_id, "LogDate": log_date, "LogFile": "/log/" + record_id}


class CheckpointTests(unittest.TestCase):
    def run_handler(self, stored, records):
        table = MagicMock()
        table.scan.return_value = {"Items": stored}
        replies = [response(json.dumps({"access_token": "token"})),
                   response(json.dumps({"records": records}))]
        replies += [response("EVENT_TYPE\nLogin\n") for _ in records]
        settings = dict.fromkeys(
            ["PRIVATE_KEY", "APP_NAME", "SUB_SYSTEM", "HOST", "CLIENT_ID",
             "CLIENT_SECRET", "USERNAME", "PASSWORD", "DYNAMODB_TABLE"], "x")
        with patch.multiple(app, CoralogixLogger=NullCoralogixLogger, **settings), \
                patch.object(app.urlrequest, "urlopen", side_effect=replies) as urlopen, \
                patch.object(app.boto3, "resource") as resource:
            resource.return_value.Table.return_value = table
            context = MagicMock()
            context.get_remaining_time_in_millis.return_value = 900000
            self.assertEqual(app.lambda_handler({}, context)["statusCode"], 200)
        batch = table.batch_writer.return_value.__enter__.return_value
        saved = {c.kwargs["Item"]["id"]: c.kwargs["Item"]["lastUpdated"]
                 for c in batch.put_item.call_args_list}
        deleted = [c.kwargs["Key"]["id"] for c in batch.delete_item.call_args_list]
        return saved, deleted, table, urlopen

    def test_parses_every_stored_and_salesforce_form(self):
        for value, expected in [
            ("2026-12-01T00:00:00.000000z", "2026-12-01T00:00:00+00:00"),
            ("2026-12-01T00:00:00z", "2026-12-01T00:00:00+00:00"),
            ("2026-12-01T13:14:15.123000z", "2026-12-01T13:14:15.123000+00:00"),
            ("2026-12-01T13:14:15.123+0000", "2026-12-01T13:14:15.123000+00:00"),
            ("2026-12-01T13:14:15.123+0530", "2026-12-01T13:14:15.123000+05:30"),
            ("2026-12-01T13:14:15-07:00", "2026-12-01T13:14:15-07:00"),
            ("2026-12-01T13:14:15Z", "2026-12-01T13:14:15+00:00"),
        ]:
            with self.subTest(value=value):
                self.assertEqual(app.parse_datetime(value).isoformat(), expected)

    def test_rejects_a_z_that_does_not_end_the_value(self):
        with self.assertRaises(ValueError):
            app.parse_datetime("2026-12-01T13:14:15z:30")

    def test_first_run_stores_lowercase_z_checkpoints(self):
        saved, deleted, table, _ = self.run_handler(
            [], [record("a", "2026-12-01T00:00:00.000+0000"),
                 record("b", "2026-12-02T00:00:00.000+0000")])
        self.assertRegex(table.put_item.call_args.kwargs["Item"]["lastUpdated"],
                         r"^\d{4}-\d\d-\d\dT00:00:00\.000000z$")
        self.assertEqual(saved, {"b": "2026-12-02T00:00:00.000z",
                                 "0": "2026-12-02T00:00:00z"})
        self.assertEqual(deleted, [])

    def test_next_run_reads_stored_checkpoints(self):
        saved, deleted, _, urlopen = self.run_handler(
            [{"id": "0", "lastUpdated": "2026-12-02T00:00:00z"},
             {"id": "old", "lastUpdated": "2026-12-01T00:00:00.000z"},
             {"id": "b", "lastUpdated": "2026-12-02T00:00:00.000z"}],
            [record("b", "2026-12-02T00:00:00.000+0000"),
             record("c", "2026-12-02T00:00:00.000+0000")])
        query = urlopen.call_args_list[1].args[0].full_url
        self.assertIn("LogDate+>=+2026-12-02T00:00:00z", query)
        # "b" is already stored, so only "c" is downloaded and saved.
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(saved, {"c": "2026-12-02T00:00:00.000z",
                                 "0": "2026-12-02T00:00:00z"})
        self.assertEqual(deleted, ["old"])


if __name__ == "__main__":
    unittest.main()
