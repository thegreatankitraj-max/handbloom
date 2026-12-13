// Netlify Function: POST /api/translate
// Uses the shared logic in lib/translate.js. On Netlify, AI Gateway injects the Anthropic
// credentials at runtime, so translation works without any API key setup.
import translate from "../../lib/translate.js";

const json = (status, body) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export default async (req, context) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  let data;
  try { data = await req.json(); } catch (e) { data = null; }
  if (!data || typeof data !== "object") {
    return json(400, { error: "invalid_request", message: "Bad request body." });
  }
  try {
    const [status, body] = await translate.handle(data, context.ip || "x");
    return json(status, body);
  } catch (e) {
    console.error("translate failed", e);
    return json(500, { error: "upstream_error", message: "Server error." });
  }
};

export const config = { path: "/api/translate" };
