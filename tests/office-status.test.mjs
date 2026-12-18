import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet } from "../functions/api/status/summary.js";
import { createStatusState, statusStateReducer, STATUS_MAX_AGE_MS } from "../src/status-state.js";

const NOW = Date.parse("2026-12-18T12:00:00.000Z");
const timestamp = (offset = 0) => new Date(NOW + offset).toISOString();
const html = (title = "Codex Office", status = 200) =>
  new Response("<title>" + title + "</title>", { status, headers: { "content-type": "text/html; charset=utf-8" } });
const report = (status = "online", checkedAt = timestamp(), code = 200) =>
  Response.json({ status, checkedAt, message: "DO_NOT_FORWARD" }, { status: code });

async function probe(t, fixtures = {}) {
  const calls = [];
  t.mock.method(Date, "now", () => NOW);
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    const location = new URL(url);
    const host = location.hostname.split(".")[0];
    const key = location.pathname.includes("/minecraft/") ? "minecraft" : host;
    if (fixtures[key] instanceof Error) throw fixtures[key];
    if (fixtures[key]) return fixtures[key];
    if (host === "office") return html();
    if (host === "search") return Response.json({ results: [{}] });
    return report();
  });
  const response = await onRequestGet();
  assert.equal(response.status, 200);
  const { services } = await response.json();
  assert.equal(services.length, 13);
  assert.equal(calls.length, 13);
  assert.equal(calls.some(({ url }) => /mesh\.|moomoo\./.test(url)), false);
  assert.doesNotMatch(JSON.stringify(services), /DO_NOT_FORWARD/);
  for (const { options } of calls) {
    assert.equal(options.redirect, "manual");
    assert.equal(options.credentials, "omit");
    assert.equal("cache" in options, false);
  }
  return { ...Object.fromEntries(services.map(row => [row.key, row])), calls };
}

test("Office checks only the named page, never access or collector state", async t => {
  const { office, calls } = await probe(t);
  assert.equal(office.name, "JackGPT Office page");
  assert.equal(office.endpoint, "https://office.jackgpt.org/");
  assert.equal(office.publicUrl, "https://office.jackgpt.org");
  assert.equal(office.status, "online");
  assert.equal(office.accessMode, undefined);
  assert.match(office.description, /access and collector freshness unverified/);
  const request = calls.find(call => call.url === office.endpoint);
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.cf.cacheEverything, false);
});

for (const [label, office] of [
  ["wrong title", html("Sign in")], ["denial", html("Codex Office", 403)],
  ["redirect", html("Codex Office", 302)], ["JSON", report()],
  ["followed redirect", Object.defineProperty(html(), "redirected", { value: true })],
  ["timeout", new Error("timeout DO_NOT_FORWARD")],
]) {
  test("Office refuses " + label, async t => {
    assert.equal((await probe(t, { office })).office.status, "offline");
  });
}

for (const [label, minecraft, expected] of [
  ["fresh", report("online", timestamp(-30000)), "online"],
  ["stale", report("online", timestamp(-180001)), "offline"],
  ["clock skew", report("online", timestamp(5000)), "online"],
  ["future", report("online", timestamp(5001)), "offline"],
  ["missing time", Response.json({ status: "online" }), "offline"],
  ["no time zone", report("online", timestamp().slice(0,-1)), "offline"],
  ["HTML", html("Access"), "offline"], ["garbage", Response.json({}), "offline"],
  ["contradictory", report("online", timestamp(), 503), "offline"],
  ["degraded", report("degraded", timestamp(), 503), "degraded"],
]) {
  test("Minecraft relay: " + label, async t => {
    const row = (await probe(t, { minecraft })).minecraft;
    assert.equal(row.status, expected);
    assert.equal(row.showEndpoint, false);
    assert.equal(row.publicUrl, "");
    if (label === "clock skew") assert.equal(row.checkedAt, timestamp());
    if (label === "fresh") {
      assert.equal(row.checkedAt, timestamp(-30000));
      const state = statusStateReducer(createStatusState([{ ...row, checkedAt: null }]), {
        type: "success", payload: { services: [row] }, now: NOW,
      });
      assert.equal(state.liveStatuses[0].status, "online");
      const expired = statusStateReducer(state, { type: "expire", now: NOW - 30000 + STATUS_MAX_AGE_MS });
      assert.equal(expired.liveStatuses[0].status, "stale");
    }
  });
}

test("partial reports remain degraded, missing worker confirmation stays offline", async t => {
  const rows = await probe(t, {
    pearl: report("degraded", timestamp(), 503), kalshi: report("degraded"),
    salad: report("offline", timestamp(), 503), status: html("Login"), app: html("Login", 403),
  });
  assert.equal(rows["pearl-desk"].status, "degraded");
  assert.equal(rows["kalshi-temperature-bot"].status, "degraded");
  assert.equal(rows["salad-compute-node"].status, "offline");
  assert.equal(rows["external-watchdog"].status, "offline");
  assert.equal(rows.openwebui.status, "offline");
});

test("Pearl ok is valid but blocked health reports never mean online", async t => {
  const rows = await probe(t, { pearl: report("ok"), salad: report("online", timestamp(), 403) });
  assert.equal(rows["pearl-desk"].status, "online");
  assert.equal(rows["salad-compute-node"].status, "offline");
});
