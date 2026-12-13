"use strict";
// Vercel serverless function: POST /api/translate
const { handle } = require("../lib/translate");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
  let data = req.body;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { data = null; } }
  if (!data || typeof data !== "object") {
    return res.status(400).json({ error: "invalid_request", message: "Bad request body." });
  }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x";
  try {
    const [status, body] = await handle(data, ip);
    res.status(status).json(body);
  } catch (e) {
    res.status(500).json({ error: "upstream_error", message: "Server error." });
  }
};
