import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const ingress = "http://127.0.0.1:8080";
const admin = "http://127.0.0.1:9070";
const workflowName = "GikyMediaReview";

async function request(url, payload, idempotencyKey, timeoutMs = 10000) {
  const headers = { "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch(url, {
    method: "POST", headers, body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { status: response.status, text: await response.text() };
}

async function register() {
  for (let index = 0; index < 40; index++) {
    try {
      const response = await request(admin + "/deployments", { uri: "http://127.0.0.1:9080" }, undefined, 3000);
      if (response.status >= 200 && response.status < 300) return;
      if (index === 39) throw new Error(response.text);
    } catch (error) {
      if (index === 39) throw error;
    }
    await delay(250);
  }
}

const signal = (key, handler, payload, idempotencyKey) =>
  request(ingress + "/restate/call/" + workflowName + "/" + key + "/" + handler, payload, idempotencyKey);
const start = (key) => request(ingress + "/restate/send/" + workflowName + "/" + key + "/run", null);
const attach = (key, timeoutMs) =>
  request(ingress + "/restate/attach", { target: "workflow", workflowName, workflowKey: key }, undefined, timeoutMs);

function success(receipt) {
  assert.ok(receipt.status >= 200 && receipt.status < 300, JSON.stringify(receipt));
}

await register();
success(await start("fixture-success"));
success(await start("fixture-failed"));
success(await start("fixture-no-refund"));
const invalid = await signal("fixture-failed", "observeTerminal", "needs_review");
assert.equal(invalid.status, 400, invalid.text);
success(await signal("fixture-failed", "observeTerminal", "failed", "fixture-terminal"));
success(await signal("fixture-failed", "observeTerminal", "failed", "fixture-terminal"));
await assert.rejects(attach("fixture-failed", 650), error => error.name === "TimeoutError");
success(await signal("fixture-success", "observeTerminal", "succeeded"));
assert.deepEqual(JSON.parse((await attach("fixture-success", 10000)).text),
                 { action: "result_ready_for_private_review" });
success(await signal("fixture-failed", "observeAccounting", "refund_confirmed"));
assert.deepEqual(JSON.parse((await attach("fixture-failed", 10000)).text),
                 { action: "failure_reconciled", disposition: "refund_confirmed" });
success(await signal("fixture-no-refund", "observeAccounting", "settled_without_refund"));
success(await signal("fixture-no-refund", "observeTerminal", "failed"));
assert.deepEqual(JSON.parse((await attach("fixture-no-refund", 10000)).text),
                 { action: "failure_reconciled", disposition: "settled_without_refund" });
console.log("Restate 1.8.1 reconciled synthetic media outcomes with separate durable accounting evidence.");
