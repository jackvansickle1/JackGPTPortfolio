import {test} from "node:test";
import assert from "node:assert/strict";
import {onRequestHead, onRequestPost} from "../functions/api/companion.js";

test("HEAD checks the deployed guide without contacting any backend", async t => {
  const upstream = t.mock.method(globalThis, "fetch", () => { throw Error("unexpected fetch"); });
  const response = onRequestHead();
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("x-guide-check"), "curated-v1");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
  assert.equal(upstream.mock.callCount(), 0);
});

async function ask(question) {
  const request = new Request("https://portfolio.test/api/companion", {method:"POST",body:JSON.stringify({question})});
  const res = await onRequestPost({request});
  assert.equal(res.status,200);
  return res.json();
}

test("workspace, demo and status questions use the current public guide", async t=>{
  const upstream=t.mock.method(globalThis,"fetch",()=>{throw Error("unexpected fetch")});
  for(const [q,match] of [
    ["Which model is running on app.jackgpt.org and what should I try in it?",/JackGPT 4\.0/],
    ["Give me a 5-minute recruiter tour.",/Walker & Dunlop/],
    ["What should I inspect in Market Desk?",/market\.jackgpt\.org/],
    ["What is new in the JackGPT ecosystem?",/4\.0/],
    ["Where do I see Moomoo?",/retired/], ["Where is JackGPT Mesh?",/private/],
    ["How should I read Salad status?",/worker telemetry/],
    ["What can I see in Kalshi?",/observations/], ["Is Pearl deployed?",/network feeds/],
    ["Is Minecraft running?",/relay/],
  ]) {
    const data=await ask(q);
    assert.equal(data.source,"guide");
    assert.match(data.answer,match);
    assert.doesNotMatch(data.answer,/JackGPT 3\.|(?:moomoo|mesh|ops)\.jackgpt\.org/);
  }
  assert.equal(upstream.mock.callCount(),0);
});

test("open questions use the assistant, but outdated defaults are not shown",async t=>{
  const upstream=t.mock.method(globalThis,"fetch",async()=>Response.json({answer:"Specific answer",dependencies:{ollama:{status:"online"}}}));
  assert.equal((await ask("How would you handle an upstream timeout?")).answer,"Specific answer");
  upstream.mock.mockImplementation(async()=>Response.json({answer:"Try JackGPT 3.8"}));
  assert.match((await ask("Which assistant does this use?")).answer,/JackGPT 4\.0/);
});
