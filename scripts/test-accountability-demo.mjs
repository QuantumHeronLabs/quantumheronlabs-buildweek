import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const get = (name) => readFileSync(new URL("../build/accountability-demo/" + name, import.meta.url), "utf8");
const scenario = JSON.parse(get("scenario.json"));
const receipt = JSON.parse(get("fixture-receipt.json"));
const html = get("index.html");
const digest = (value) => createHash("sha256").update(JSON.stringify(value, Object.keys(value).sort())).digest("hex");
assert.equal(scenario.synthetic, true);
assert.equal(scenario.work_id, receipt.work_id);
assert.equal(scenario.authorization.decision, "approved");
assert.equal(scenario.authorization.action.external_write, false);
assert.equal(scenario.changed_action.decision, "not_approved");
assert.equal(scenario.changed_action.action.external_write, true);
for (const item of [scenario.authorization, scenario.changed_action]) {
  assert.equal(item.action_sha256, digest(item.action));
  assert.ok(html.includes(item.action_sha256), "visible action hash matches source");
  for (const value of Object.values(item.action).filter((v) => typeof v === "string")) {
    assert.ok(html.includes(value), "visible scope matches " + value);
  }
}
assert.notEqual(scenario.authorization.action_sha256, scenario.changed_action.action_sha256);
assert.equal(receipt.schema, "heron.trace_receipt/v1");
assert.equal(receipt.task.task_status, "completed");
assert.equal(receipt.accounting.state, "unverified");
assert.equal(receipt.accounting.acknowledged_executions, 2);
assert.equal(receipt.accounting.observed_executions, 3);
assert.equal(receipt.accounting.acknowledged_observed_cost_usd, "0.02");
assert.equal(receipt.accounting.total_task_cost_usd, null);
assert.equal(receipt.executions.length, 3);
assert.equal(new Set(receipt.executions.map((e) => e.execution_id)).size, 3);
assert.equal(receipt.sources.proxy_receipts.matched_rows, 4);
assert.equal(receipt.sources.proxy_receipts.duplicate_rows, 1);
assert.equal(receipt.sources.outbox_pending.matched_rows, 1);
for (const [id, state, cost] of [
  ["exec-demo-check", "acknowledged_zero", "0"],
  ["exec-demo-draft", "acknowledged_nonzero", "0.02"],
  ["exec-demo-verify", "unverified", null],
]) {
  const execution = receipt.executions.find((e) => e.execution_id === id);
  assert.equal(execution.spend_state, state);
  assert.equal(execution.acknowledged_cost_usd, cost);
  assert.ok(html.includes(id));
}
assert.equal(receipt.executions.find((e) => e.execution_id === "exec-demo-verify").provider_cost_usd, null);
assert.match(html, /data-proof="executions">3</);
assert.match(html, /data-proof="subtotal">\$0\.02</);
assert.match(html, /data-proof="total">Unknown</);
assert.match(html, /2 of 3 executions/);
assert.match(html, /4 proxy receipt rows; 1 duplicate/);
assert.match(html, /does not send, authorize, reconcile or execute anything/);
console.log("Accountability synthetic scenario, scope hashes, receipt and visible claims match.");
