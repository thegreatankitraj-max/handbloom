"use strict";
/*
 * Shared translation logic, used by server.js (local/VPS), netlify/functions/translate.mjs (Netlify)
 * and api/translate.js (Vercel).
 * handle(data, ip) resolves to [httpStatus, jsonBody].
 *
 * Two providers:
 *   - "openai"    (default, no key needed): any OpenAI-compatible chat API with image input.
 *                 Defaults to the free LLM7 service, which accepts the placeholder key "unused".
 *   - "anthropic" (used automatically when ANTHROPIC_API_KEY is set): higher accuracy.
 */

// Simple per-IP rate limit. On serverless hosts this is per instance, so treat it as a soft limit.
const hits = new Map();
function limited(ip) {
  const limit = Number(process.env.RATE_LIMIT_PER_MIN) || 25;
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > limit;
}

// Pull one JSON value out of a model reply: whole text, a code fence, or first { to last }.
function parseJson(text) {
  const tries = [text];
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) tries.push(fence[1]);
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a > -1 && b > a) tries.push(text.slice(a, b + 1));
  for (const t of tries) { try { return JSON.parse(t); } catch (e) { /* next */ } }
  return null;
}

function config() {
  const anthropicKey = process.env.ANTHROPIC_API_KEY || "";
  const provider = process.env.PROVIDER || (anthropicKey ? "anthropic" : "openai");
  return {
    provider,
    anthropicKey,
    // On Netlify, AI Gateway sets ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL automatically.
    anthropicBase: (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, "").replace(/\/v1$/, ""),
    anthropicModels: {
      accurate: process.env.MODEL_ACCURATE || "claude-sonnet-5-5",
      quick: process.env.MODEL_LIVE || "claude-haiku-5-5",
    },
    base: (process.env.OPENAI_BASE_URL || "https://api.llm7.io/v1").replace(/\/+$/, ""),
    openaiKey: process.env.OPENAI_API_KEY || "unused",
    openaiModel: process.env.OPENAI_MODEL || "",
  };
}

function describe() {
  const c = config();
  return c.provider === "anthropic"
    ? "Translation provider: Anthropic API."
    : "Translation provider: " + c.base + " (no API key needed by default; set OPENAI_BASE_URL to change it).";
}

// For the OpenAI-compatible route, find a model that accepts images when none is named.
let visionCache = { id: null, at: 0 };
async function findVisionModel(c) {
  if (c.openaiModel) return c.openaiModel;
  if (visionCache.id && Date.now() - visionCache.at < 3600000) return visionCache.id;
  if (!visionCache.id && Date.now() - visionCache.at < 300000 && visionCache.at) return "default";
  let id = null;
  try {
    const r = await fetch(c.base + "/models", { headers: { authorization: "Bearer " + c.openaiKey } });
    const j = await r.json();
    const list = Array.isArray(j) ? j : (j.data || []);
    const v = list.find((m) => m && m.modalities && Array.isArray(m.modalities.input) && m.modalities.input.indexOf("image") > -1);
    id = v ? v.id : null;
  } catch (e) { /* use the default name below */ }
  visionCache = { id, at: Date.now() };
  return id || "default";
}

function errOut(status, provider) {
  const code = status === 401 || status === 403 ? "sampling_disabled"
    : status === 429 || status === 402 ? "rate_limited"
    : (status === 400 || status === 413 || status === 422) ? "image_rejected"
    : "upstream_error";
  console.error(provider + " service returned", status);
  return [code === "rate_limited" ? 429 : 502, { error: code, message: "Model service error " + status }];
}

async function viaAnthropic(c, tier, images, prompt) {
  const model = tier === "quick" ? c.anthropicModels.quick : c.anthropicModels.accurate;
  const content = images.map((b64) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } }));
  content.push({ type: "text", text: prompt });
  let r;
  try {
    r = await fetch(c.anthropicBase + "/v1/messages", {
      method: "POST",
      headers: { "x-api-key": c.anthropicKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 1024, messages: [{ role: "user", content }] }),
    });
  } catch (e) { return { err: [502, { error: "upstream_error", message: "Could not reach the model service." }] }; }
  if (!r.ok) return { err: errOut(r.status, "anthropic") };
  let out; try { out = await r.json(); } catch (e) { return { err: [502, { error: "upstream_error", message: "Bad reply." }] }; }
  return { text: (out.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n") };
}

async function viaOpenAI(c, images, prompt) {
  const model = await findVisionModel(c);
  const content = images.map((b64) => ({ type: "image_url", image_url: { url: "data:image/jpeg;base64," + b64 } }));
  content.push({ type: "text", text: prompt });
  let r;
  try {
    r = await fetch(c.base + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + c.openaiKey },
      body: JSON.stringify({ model, max_tokens: 1024, temperature: 0.2, messages: [{ role: "user", content }] }),
    });
  } catch (e) { return { err: [502, { error: "upstream_error", message: "Could not reach the model service." }] }; }
  if (!r.ok) return { err: errOut(r.status, "openai-compatible") };
  let out; try { out = await r.json(); } catch (e) { return { err: [502, { error: "upstream_error", message: "Bad reply." }] }; }
  const m = out && out.choices && out.choices[0] && out.choices[0].message;
  let text = m ? m.content : "";
  if (Array.isArray(text)) text = text.map((p) => (p && p.text) || "").join("\n");
  return { text: typeof text === "string" ? text : "" };
}

async function handle(data, ip) {
  const c = config();
  if (c.provider === "anthropic" && !c.anthropicKey) return [503, { error: "sampling_disabled", message: "No API key configured." }];
  if (limited(ip || "x")) return [429, { error: "rate_limited", message: "Too many requests." }];
  const prompt = data && typeof data.prompt === "string" ? data.prompt : "";
  const images = data && Array.isArray(data.images) ? data.images : [];
  if (!prompt || prompt.length > 20000 || images.length < 1 || images.length > 8 ||
      images.some((s) => typeof s !== "string" || s.length > 4 * 1024 * 1024 || !/^[A-Za-z0-9+/=]+$/.test(s))) {
    return [400, { error: "invalid_request", message: "Invalid prompt or images." }];
  }
  const res = c.provider === "anthropic"
    ? await viaAnthropic(c, data.tier, images, prompt)
    : await viaOpenAI(c, images, prompt);
  if (res.err) return res.err;
  if (!res.text || !res.text.trim()) return [502, { error: "empty_completion", message: "Empty reply." }];
  const parsed = parseJson(res.text);
  if (parsed === null) return [502, { error: "invalid_json", message: "Reply was not JSON." }];
  return [200, { result: parsed }];
}

module.exports = { handle, describe };
