import test from "node:test"
import assert from "node:assert/strict"
import { orderedWorkers, normalizeWorkerUrl, readWorkerPool, saveWorkerPool, workerRejected, isTelegramError } from "../lib/telegram-worker-pool"

const rows = [
  { id: "a1", provider: "Cloudflare", enabled: true },
  { id: "a2", provider: "Cloudflare", enabled: true },
  { id: "b1", provider: "Fastly", enabled: true },
  { id: "b2", provider: "Fastly", enabled: false },
  { id: "c1", provider: "Netlify", enabled: true },
]
test("provider failover interleaves providers and skips disabled routes", () => {
  assert.deepEqual(orderedWorkers(rows, "PROVIDER").map(w => w.id), ["a1","b1","c1","a2"])
  assert.deepEqual(orderedWorkers(rows, "PRIORITY").map(w => w.id), ["a1","a2","b1","c1"])
})
test("endpoint normalization and strict origin validation", () => {
  assert.equal(normalizeWorkerUrl("https://a.workers.dev"), "https://a.workers.dev/telegram")
  assert.equal(normalizeWorkerUrl("https://p.supabase.co/functions/v1/telegram"), "https://p.supabase.co/functions/v1/telegram")
  for (const url of ["http://a.workers.dev","https://127.0.0.1","https://a.workers.dev.evil.org","https://a.workers.dev:8443","https://user@a.workers.dev","https://a.workers.dev/?key=secret"]) assert.throws(() => normalizeWorkerUrl(url))
})
test("legacy configuration is carried over without changing encryption", () => {
  const old = readWorkerPool(null, "https://a.workers.dev", "encrypted")
  const next = saveWorkerPool(JSON.stringify({ strategy: "PROVIDER", workers: [{...old.workers[0], secret:""}] }), old, s => s)
  assert.equal(next.workers[0].secretEncrypted, "encrypted")
  assert.equal(next.workers[0].url, "https://a.workers.dev/telegram")
  assert.deepEqual(readWorkerPool('{"strategy":"PROVIDER","workers":[]}', "https://a.workers.dev", "encrypted").workers, [])
  assert.throws(() => saveWorkerPool(JSON.stringify({ strategy: "PROVIDER", workers: [{...old.workers[0], url:"https://b.workers.dev", secret:""}] }), old, s => s))
})
test("relay errors distinguish safe rejection from ambiguous delivery and Telegram errors", () => {
  assert.equal(workerRejected({ relay_status: "rejected" }), true)
  assert.equal(workerRejected({ error_code: 401, description: "Worker secret is invalid." }), true)
  assert.equal(workerRejected({ relay_status: "unknown", error_code: 502 }), false)
  assert.equal(isTelegramError({ ok: false, error_code: 401, description: "Unauthorized" }, false), true)
  assert.equal(isTelegramError({ ok: false, error_code: 401, description: "Worker secret is invalid." }, false), false)
})
