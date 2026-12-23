#!/usr/bin/env python3
"""Create an entirely synthetic trace with the real Workstation read-only reader.

All stores are explicit temporary files. The reader receives no defaults, real
identities, customer data, credentials, backend endpoints, or API calls.
"""
import hashlib
import json
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import argparse

WORK = "task-demo-weekly-042"
TRACE = "a" * 32
HEADER = "00-" + TRACE + "-" + "b" * 16 + "-01"
EXEC_IDS = ("exec-demo-draft", "exec-demo-check", "exec-demo-verify")


def generate(reader: Path):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        state = root / "state"
        router = root / "router.sqlite"
        governor = root / "governor.json"
        outbox = root / "outbox"
        for path in (state / "tasks", state / "task-proxy" / "receipts",
                     state / "task-workspaces" / WORK, outbox / "accepted",
                     outbox / "pending", outbox / "dead-letter"):
            path.mkdir(parents=True)

        def write(path, data):
            path.write_text(json.dumps(data) + "\n", encoding="utf-8")

        def lines(path, rows):
            path.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")

        write(state / "tasks" / (WORK + ".json"), {
            "schema_version": 1, "task_id": WORK, "trace_id": TRACE,
            "traceparent": HEADER, "status": "completed"})
        lines(state / "task-events.jsonl", [
            {"schema_version": 1, "task_id": WORK, "seq": 1, "at": 100,
             "kind": "submitted"},
            {"schema_version": 1, "task_id": WORK, "seq": 2, "at": 101,
             "kind": "completed"}])
        write(state / "task-workspaces" / WORK / "execution-attempt-1.json", {
            "schema": "heron.task_execution/v1", "work_id": WORK, "task_id": WORK,
            "trace_id": TRACE, "traceparent": HEADER, "span_id": "b" * 16,
            "attempt": 1})
        # The first execution is logged twice. The three distinct executions
        # are not the same thing as four rows. Nothing here ever executes.
        lines(state / "task-proxy" / "receipts" / (WORK + ".jsonl"), [
            {"schema": "heron.task_proxy_receipt/v1", "task_id": WORK,
             "trace_id": TRACE, "execution_id": eid, "receipt_persistence": "persisted",
             "http_status": 200} for eid in (*EXEC_IDS, EXEC_IDS[0])])

        with sqlite3.connect(router) as conn:
            conn.execute("CREATE TABLE requestDetails(id TEXT, data TEXT)")
            conn.execute("CREATE TABLE usageHistory(id INTEGER, executionId TEXT, traceId TEXT, meta TEXT, cost REAL, promptTokens INTEGER, completionTokens INTEGER, apiKey TEXT)")
            for eid, cost, cost_state in zip(EXEC_IDS, (0.02, 0, 0), ("known", "zero", "unknown")):
                receipt = {"execution_id": eid, "heron": {"work_id": WORK, "trace_id": TRACE},
                           "cost": {"amount": cost, "state": cost_state, "currency": "USD"},
                           "usage": {"prompt_tokens": 3, "completion_tokens": 2}}
                conn.execute("INSERT INTO requestDetails VALUES(?,?)", (eid, json.dumps({"receipt": receipt})))
        # Governor is deliberately missing the pending execution and contains
        # exactly one accepted record also present in the accepted outbox.
        def spend_payload(eid, cost):
            return {"schema": "heron.spend_report/v1", "request_id": eid,
                    "execution_id": eid, "work_id": WORK, "trace_id": TRACE,
                    "cost_usd": cost, "input_tokens": 3, "output_tokens": 2}
        write(governor, {"observations": [spend_payload(EXEC_IDS[0], 0.02)]})
        for eid, folder, cost, status in zip(
                EXEC_IDS, ("accepted", "accepted", "pending"), (0.02, 0, 0),
                ("accepted", "accepted", "pending")):
            key = hashlib.sha256(eid.encode()).hexdigest() + ".json"
            write(outbox / folder / key, {
                "last_status": status, "payload": spend_payload(eid, cost)})
        def snapshot():
            return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
                    for p in root.rglob("*") if p.is_file()}
        before = snapshot()
        result = subprocess.run(
            [str(reader), "task", "trace", "--work-id", WORK, "--json",
             "--state-dir", str(state), "--router-db", str(router),
             "--governor-state", str(governor), "--spend-outbox", str(outbox)],
            check=True, text=True, capture_output=True, timeout=20)
        assert snapshot() == before, "reader altered a synthetic evidence store"
        report = json.loads(result.stdout)
        assert report["accounting"]["state"] == "unverified"
        assert report["accounting"]["acknowledged_observed_cost_usd"] == "0.02"
        assert report["accounting"]["total_task_cost_usd"] is None
        assert len(report["executions"]) == 3
        return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reader", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    report = generate(args.reader.resolve(strict=True))
    args.output.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print("Read-only synthetic trace fixture: verified input hashes unchanged.")
